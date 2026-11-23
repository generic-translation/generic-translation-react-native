import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { ReactElement } from "react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** Let pending promises (storage reads, translation loads) settle inside act(). */
export async function settle(rounds = 6): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await tick();
    });
  }
}

export async function render(element: ReactElement): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(element);
  });
  await settle();
  return renderer;
}

type Json = ReturnType<ReactTestRenderer["toJSON"]>;
type JsonNode = Exclude<Json, null | unknown[]>;

/** Plain-text content of the rendered tree. */
export function text(renderer: ReactTestRenderer): string {
  const walk = (node: unknown): string => {
    if (node === null || node === undefined) return "";
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(walk).join("");
    return walk((node as JsonNode).children);
  };
  return walk(renderer.toJSON());
}

/** Compact structural dump: `Text[Hola, Text(bold)[mundo]]`. */
export function shape(renderer: ReactTestRenderer): string {
  const walk = (node: unknown): string => {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(walk).join("");
    const n = node as { type: string; props: { testID?: string; id?: string }; children: unknown[] | null };
    const tag = n.props.testID ?? n.props.id;
    const inner = (n.children ?? []).map(walk).join("");
    return `${n.type}${tag ? `(${tag})` : ""}[${inner}]`;
  };
  const json = renderer.toJSON();
  return Array.isArray(json) ? json.map(walk).join("") : walk(json);
}
