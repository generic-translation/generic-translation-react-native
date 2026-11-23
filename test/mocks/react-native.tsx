// A tiny stand-in for `react-native` so the library can be rendered with react-test-renderer
// without a native runtime. Host components render as plain elements named after the component.
import { createElement, type ReactNode } from "react";
import { vi } from "vitest";

type Props = Record<string, unknown> & { children?: ReactNode };
const host = (name: string) => {
  const component = (props: Props) => createElement(name, props, props.children);
  component.displayName = name;
  return component;
};

export const View = host("View");
export const Text = host("Text");
export const Pressable = host("Pressable");
export const ScrollView = host("ScrollView");
export function Modal({ visible, children, ...rest }: Props) {
  return visible ? createElement("Modal", rest, children) : null;
}

export const StyleSheet = {
  create: <S,>(styles: S) => styles,
};

export const I18nManager = {
  isRTL: false,
  allowRTL: vi.fn(),
  forceRTL: vi.fn(),
};

export const Platform = { OS: "ios" as const };
