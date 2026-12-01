"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CameraOff, Keyboard, Loader2, ScanLine } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

/** Minimal typing for the browser's built-in BarcodeDetector (Chrome/Android). */
interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
interface NativeBarcodeDetectorCtor {
  new (opts?: { formats: string[] }): NativeBarcodeDetector;
  getSupportedFormats(): Promise<string[]>;
}

const NATIVE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"];

type CameraState = "starting" | "scanning" | "unavailable" | "denied";

/**
 * Camera barcode scanner. Calls onDetected once with the code, then closes.
 * Typing the code is always available as a fallback.
 */
export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
  title = "Scan a barcode",
  description = "Point the camera at the barcode. It scans automatically.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (code: string) => void;
  title?: string;
  description?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ScannerBody
          title={title}
          description={description}
          onDone={(code) => {
            onOpenChange(false);
            onDetected(code);
          }}
          onCancel={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  );
}

function ScannerBody({
  title,
  description,
  onDone,
  onCancel,
}: {
  title: string;
  description: string;
  onDone: (code: string) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("starting");
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string>();
  const doneRef = useRef(false);
  // Always calls the latest onDone without restarting the camera.
  const report = useEffectEvent((code: string) => onDone(code));

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let zxingControls: { stop: () => void } | null = null;

    const found = (raw: string) => {
      const code = raw.trim();
      if (!code || doneRef.current || stopped) return;
      doneRef.current = true;
      navigator.vibrate?.(60);
      report(code);
    };

    const start = async () => {
      const video = videoRef.current;
      if (!video || !navigator.mediaDevices?.getUserMedia) {
        setState("unavailable");
        setManual(true);
        return;
      }
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      };
      try {
        const Native = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }).BarcodeDetector;
        const supported = Native ? await Native.getSupportedFormats().catch(() => []) : [];
        const formats = NATIVE_FORMATS.filter((f) => supported.includes(f));

        if (Native && formats.includes("ean_13")) {
          // Built-in detector: fast and battery friendly.
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stopped) return;
          video.srcObject = stream;
          await video.play();
          setState("scanning");
          const detector = new Native({ formats });
          const tick = async () => {
            if (stopped || doneRef.current) return;
            try {
              if (video.readyState >= 2) {
                const codes = await detector.detect(video);
                if (codes[0]?.rawValue) return found(codes[0].rawValue);
              }
            } catch {
              /* frame not ready; try again */
            }
            timer = setTimeout(tick, 150);
          };
          void tick();
        } else {
          // Fallback for browsers without BarcodeDetector (e.g. iPhone Safari).
          const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
            import("@zxing/browser"),
            import("@zxing/library"),
          ]);
          if (stopped) return;
          const hints = new Map();
          hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.EAN_13,
            BarcodeFormat.EAN_8,
            BarcodeFormat.UPC_A,
            BarcodeFormat.UPC_E,
            BarcodeFormat.CODE_128,
            BarcodeFormat.CODE_39,
            BarcodeFormat.ITF,
            BarcodeFormat.QR_CODE,
          ]);
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
          zxingControls = await reader.decodeFromConstraints(constraints, video, (result) => {
            if (result) found(result.getText());
          });
          if (stopped) zxingControls.stop();
          else setState("scanning");
        }
      } catch (e) {
        if (stopped) return;
        const name = e instanceof DOMException ? e.name : "";
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
        setManual(true);
      }
    };

    void start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      zxingControls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const submitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    const code = typed.replace(/\s+/g, "");
    if (!code) return setTypedError("Enter the numbers under the barcode");
    if (code.length > 64) return setTypedError("That code is too long");
    doneRef.current = true;
    onDone(code);
  };

  return (
    <DialogContent size="sm" title={title} description={manual ? "Type the numbers printed under the barcode." : description}>
      <DialogBody className="space-y-4">
        {!manual && (
          <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} className="size-full object-cover" playsInline muted aria-label="Camera preview" />
            {/* Aiming frame */}
            <div className="pointer-events-none absolute inset-x-[12%] top-1/2 h-[38%] -translate-y-1/2 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              {state === "scanning" && <span className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded bg-critical/90" />}
            </div>
            {state === "starting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                <Loader2 className="size-5 animate-spin" />
                <span className="text-xs">Starting camera… allow camera access if asked</span>
              </div>
            )}
          </div>
        )}

        {(state === "denied" || state === "unavailable") && (
          <div className="flex gap-3 rounded-md border bg-muted/50 p-3 text-[13px]">
            <CameraOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-muted-foreground">
              {state === "denied"
                ? "Camera access was blocked. Allow the camera for this site in your browser settings, or type the barcode below."
                : "No camera is available here. Type the barcode below instead."}
            </p>
          </div>
        )}

        {manual ? (
          <form onSubmit={submitTyped} noValidate className="space-y-3">
            <Field label="Barcode" htmlFor="scan-typed" error={typedError}>
              <Input
                id="scan-typed"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                inputMode="numeric"
                autoComplete="off"
                placeholder="6001234567890"
                className="font-mono"
                autoFocus
                aria-invalid={!!typedError}
              />
            </Field>
            <Button type="submit" className="w-full">
              <ScanLine /> Use this barcode
            </Button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setManual(true)}
            className="flex w-full items-center justify-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Keyboard className="size-4" /> Type the barcode instead
          </button>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </DialogFooter>
    </DialogContent>
  );
}
