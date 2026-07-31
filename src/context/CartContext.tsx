"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { pieces, type Piece } from "@/lib/pieces";

type CartState = {
  ids: string[];
  items: Piece[];
  count: number;
  has: (id: string) => boolean;
  add: (id: string) => void;
  remove: (id: string) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
};

const Ctx = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  // Every piece is a one-off, so a quantity field would be lying — a piece is
  // either in the bag or it is not.
  const add = useCallback((id: string) => {
    setIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setOpen(true);
  }, []);

  const remove = useCallback((id: string) => {
    setIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const value = useMemo<CartState>(() => {
    const items = ids
      .map((id) => pieces.find((p) => p.id === id))
      .filter((p): p is Piece => Boolean(p));
    return {
      ids,
      items,
      count: ids.length,
      has: (id) => ids.includes(id),
      add,
      remove,
      open,
      setOpen,
    };
  }, [ids, add, remove, open]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
