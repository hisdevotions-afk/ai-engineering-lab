// Geração de uma trilha para tema livre: portão de escopo → geração (+1 reparo) → auditoria (+1 correção).
// Puro: o LLM entra por `complete`, então o pipeline é testável sem rede e roda no servidor.
import type { AuditNote, Concept, Origin } from '@/engine/types';
import {
  AUDIT_SYSTEM,
  GENERATE_SYSTEM,
  SCOPE_SYSTEM,
  generatePrompt,
  renderForAudit,
  repairPrompt,
  scopePrompt,
} from './prompts';
import { extractJson, parseBundle, toConcepts, type WireBundle } from './schema';

export type Complete = (req: {
  system: string;
  prompt: string;
  maxTokens: number;
}) => Promise<string>;

export interface GenerateDeps {
  complete: Complete;
  /** Conceitos do núcleo (verificados). */
  core: Concept[];
  /** Conceitos gerados antes: podem servir de pré-requisito. */
  previous: Concept[];
  model: string;
  now?: () => number;
}

export type GenerateCode = 'invalid_topic' | 'out_of_scope' | 'llm_error' | 'invalid_output';

export type GenerateResult =
  | { ok: true; topic: string; goal: string; concepts: Concept[]; audit: Origin['audit'] }
  | { ok: false; code: GenerateCode; message: string; details?: string[] };

export const TOPIC_MIN = 3;
export const TOPIC_MAX = 200;
const GENERATE_TOKENS = 12_000;
const SMALL_TOKENS = 1_000;
const AUDIT_TOKENS = 3_000;

/** Tira caracteres de controle e espaços repetidos; devolve undefined se o tema não serve. */
export function cleanTopic(raw: string): string | undefined {
  const printable = [...raw].map((ch) =>
    ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch,
  );
  const t = printable.join('').replace(/\s+/g, ' ').trim();
  return t.length >= TOPIC_MIN && t.length <= TOPIC_MAX ? t : undefined;
}

class Fail extends Error {
  constructor(
    readonly code: GenerateCode,
    message: string,
    readonly details?: string[],
  ) {
    super(message);
  }
}

async function ask(deps: GenerateDeps, system: string, prompt: string, maxTokens: number) {
  try {
    return await deps.complete({ system, prompt, maxTokens });
  } catch (e) {
    throw new Fail('llm_error', (e as Error).message || 'Falha ao chamar o provedor.');
  }
}

const jsonOf = (text: string): unknown => {
  try {
    return extractJson(text);
  } catch (e) {
    return { __parseError: (e as Error).message };
  }
};

export async function generateTopic(rawTopic: string, deps: GenerateDeps): Promise<GenerateResult> {
  const input = cleanTopic(rawTopic);
  if (!input)
    return {
      ok: false,
      code: 'invalid_topic',
      message: `Descreva o tema em ${TOPIC_MIN} a ${TOPIC_MAX} caracteres.`,
    };
  const now = deps.now ?? Date.now;
  try {
    // 1. portão de escopo
    const gate = jsonOf(await ask(deps, SCOPE_SYSTEM, scopePrompt(input), SMALL_TOKENS)) as {
      inScope?: unknown;
      topic?: unknown;
      reason?: unknown;
    };
    if (typeof gate.inScope !== 'boolean')
      throw new Fail(
        'invalid_output',
        'O modelo não respondeu ao portão de escopo no formato esperado.',
      );
    if (!gate.inScope)
      return {
        ok: false,
        code: 'out_of_scope',
        message:
          (typeof gate.reason === 'string' && gate.reason.trim()) ||
          'Esse tema está fora de Engenharia de IA, software e arquitetura de sistemas.',
      };
    const topic =
      typeof gate.topic === 'string' && gate.topic.trim() ? gate.topic.trim().slice(0, 120) : input;

    // 2. geração, com um reparo guiado pelos erros do validador
    const known = [...deps.core, ...deps.previous];
    const knownIds = new Set(known.map((c) => c.id as string));
    const knownProps = new Set(known.flatMap((c) => (c.propositions ?? []).map((q) => q.id)));
    const base = generatePrompt(topic, [...deps.core, ...deps.previous]);
    const build = (bundle: WireBundle, audit: Origin['audit']) =>
      toConcepts(bundle, { topic, model: deps.model, now: now(), audit, core: known });
    const validate = (text: string): { bundle?: WireBundle; errors: string[] } => {
      const parsed = parseBundle(jsonOf(text), knownIds, knownProps);
      if (!parsed.ok) return { errors: parsed.errors };
      try {
        build(parsed.value, { status: 'skipped', notes: [] });
        return { bundle: parsed.value, errors: [] };
      } catch (e) {
        return { errors: [(e as Error).message] };
      }
    };
    const generate = async (prompt: string, retryWith?: string) => {
      let text = await ask(deps, GENERATE_SYSTEM, prompt, GENERATE_TOKENS);
      let v = validate(text);
      if (!v.bundle && retryWith !== 'no-repair') {
        text = await ask(
          deps,
          GENERATE_SYSTEM,
          repairPrompt(prompt, text, v.errors),
          GENERATE_TOKENS,
        );
        v = validate(text);
      }
      if (!v.bundle)
        throw new Fail('invalid_output', 'O modelo não devolveu uma trilha válida.', v.errors);
      return v.bundle;
    };
    let bundle = await generate(base);

    // 3. auditoria; erro de conteúdo dispara uma correção e uma nova auditoria
    const audit = async (b: WireBundle): Promise<Origin['audit']> => {
      try {
        const out = jsonOf(
          await deps.complete({
            system: AUDIT_SYSTEM,
            prompt: renderForAudit(b),
            maxTokens: AUDIT_TOKENS,
          }),
        ) as {
          notes?: unknown;
        };
        if (!Array.isArray(out.notes)) return { status: 'skipped', notes: [] };
        const notes: AuditNote[] = out.notes
          .map((n): AuditNote | undefined => {
            const o = n as Record<string, unknown>;
            if (typeof o.text !== 'string' || !o.text.trim()) return undefined;
            return {
              where: typeof o.where === 'string' ? o.where.slice(0, 120) : 'geral',
              severity: o.severity === 'error' ? 'error' : 'warn',
              text: o.text.trim().slice(0, 500),
            };
          })
          .filter((n): n is AuditNote => n !== undefined)
          .slice(0, 12);
        return { status: notes.length ? 'flagged' : 'clean', notes };
      } catch {
        return { status: 'skipped', notes: [] };
      }
    };
    let result = await audit(bundle);
    const errors = result.notes.filter((n) => n.severity === 'error');
    if (errors.length) {
      try {
        const fixed = await generate(
          `${base}\n\nUma revisão técnica apontou ERROS na versão anterior. Gere a trilha de novo corrigindo-os:\n${errors.map((n) => `- ${n.where}: ${n.text}`).join('\n')}`,
          'no-repair',
        );
        bundle = fixed;
        result = await audit(bundle);
      } catch {
        // a correção falhou: segue com a versão original e as ressalvas à vista
      }
    }
    const { concepts, goal } = build(bundle, result);
    return { ok: true, topic, goal, concepts, audit: result };
  } catch (e) {
    if (e instanceof Fail)
      return { ok: false, code: e.code, message: e.message, details: e.details };
    throw e;
  }
}
