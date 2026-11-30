"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/primitives";
import { API_TOKEN_KEY } from "@/lib/data/http-repository";

/**
 * Shown when data can't load. With the Cloudflare backend, a missing or wrong
 * access token is the most common cause, so the token can be entered right here.
 */
export function ConnectionError() {
  const { error, retry, backend } = useInventory();
  const [token, setToken] = useState("");
  const needsToken = backend === "cloudflare";

  return (
    <div className="max-w-xl space-y-4">
      <ErrorState message={error ?? "Unknown error"} onRetry={retry} />
      {needsToken && (
        <form
          className="rounded-lg border bg-card p-4 shadow-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (!token.trim()) return;
            localStorage.setItem(API_TOKEN_KEY, token.trim());
            setToken("");
            retry();
          }}
        >
          <div className="mb-3 flex items-start gap-3">
            <KeyRound className="mt-0.5 size-4 text-muted-foreground" />
            <div className="text-[13px]">
              <p className="font-medium">Enter your access token</p>
              <p className="text-muted-foreground">
                This app syncs through Cloudflare and needs the access token set on the server. It is saved only in this browser.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste access token"
              aria-label="Access token"
              autoComplete="off"
            />
            <Button type="submit" disabled={!token.trim()}>Connect</Button>
          </div>
        </form>
      )}
    </div>
  );
}
