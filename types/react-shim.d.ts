// Minimaler Ersatz für @types/react (Paket-Installation ist hier nicht möglich).
// Prüft den UI-Code auf alles außer React-spezifische Typen (Props sind lose typisiert).
declare module 'react' {
  export type ReactNode = any;
  export type CSSProperties = Record<string, any>;
  export type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } };
  export type KeyboardEvent<T = any> = any;
  export type MouseEvent<T = any> = any;
  export type PointerEvent<T = any> = any;
  export type FormEvent<T = any> = any;
  export type RefObject<T> = { current: T | null };
  export type MutableRefObject<T> = { current: T };
  export type Dispatch<A> = (a: A) => void;
  export type SetStateAction<S> = S | ((prev: S) => S);
  export type FC<P = {}> = (p: P) => any;
  export type ComponentProps<T> = any;
  export function useState<S>(init: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  export function useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useLayoutEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useMemo<T>(fn: () => T, deps: readonly unknown[]): T;
  export function useCallback<T extends (...a: any[]) => any>(fn: T, deps: readonly unknown[]): T;
  export function useRef<T>(init: T): MutableRefObject<T>;
  export function useRef<T>(init: T | null): RefObject<T>;
  export function useRef<T = undefined>(): MutableRefObject<T | undefined>;
  export function useSyncExternalStore<T>(sub: (cb: () => void) => () => void, get: () => T, getServer?: () => T): T;
  export function useId(): string;
  export function useReducer(...a: any[]): any;
  export function memo<T>(c: T): T;
  export function forwardRef(...a: any[]): any;
  export function createContext<T>(v: T): any;
  export function useContext<T = any>(c: any): T;
  export const Fragment: any;
  export const StrictMode: any;
  const React: any;
  export default React;
}
declare namespace React {
  type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } };
  type ReactNode = any;
  type CSSProperties = Record<string, any>;
}
declare module '*.css';
declare module 'react/jsx-runtime' {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(n: any): void };
}
declare module 'react-dom' {
  export function createPortal(n: any, el: Element): any;
  export function flushSync(fn: () => void): void;
}
declare namespace JSX {
  interface IntrinsicElements {
    [name: string]: any;
  }
  interface Element {}
  interface IntrinsicAttributes {
    key?: any;
  }
}

declare module 'liftrank:capacitor';
