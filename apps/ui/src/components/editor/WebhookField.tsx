import { useState, useEffect, useId } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTestWebhook } from "@/api/queries";
import { cn } from "@/lib/cn";

export interface WebhookFieldProps {
  value: string;
  onChange: (next: string) => void;
  error?: string;
}

type TestResult = { ok: true } | { ok: false; message: string } | null;

const DISCORD_RE = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//;

export function WebhookField({ value, onChange, error }: WebhookFieldProps) {
  const id = useId();
  const errId = `${id}-err`;
  const statusId = `${id}-status`;
  const [testResult, setTestResult] = useState<TestResult>(null);
  const { mutate: testWebhook, isPending } = useTestWebhook();

  // Auto-clear status after 5s
  useEffect(() => {
    if (!testResult) return;
    const t = setTimeout(() => setTestResult(null), 5000);
    return () => clearTimeout(t);
  }, [testResult]);

  const canTest = DISCORD_RE.test(value);

  function handleTest() {
    if (!canTest) return;
    testWebhook(value, {
      onSuccess: (data) => {
        if (data.ok) {
          setTestResult({ ok: true });
        } else {
          setTestResult({ ok: false, message: `Webhook returned ${data.status}` });
        }
      },
      onError: (err) => {
        setTestResult({ ok: false, message: err.message ?? "Request failed" });
      },
    });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <Input
          id={id}
          type="url"
          value={value}
          onChange={(e) => {
            setTestResult(null);
            onChange(e.target.value);
          }}
          placeholder="https://discord.com/api/webhooks/..."
          aria-describedby={cn(error && errId, testResult && statusId).trim() || undefined}
          className={cn("flex-1 h-9 text-sm font-mono", error && "border-destructive")}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canTest || isPending}
          onClick={handleTest}
          className="shrink-0 h-9"
        >
          {isPending ? "Testing…" : "Test"}
        </Button>
      </div>

      {error && (
        <p id={errId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      {testResult && (
        <p
          id={statusId}
          role="status"
          className={cn(
            "text-xs font-medium",
            testResult.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
          )}
        >
          {testResult.ok
            ? "✓ Test message sent successfully"
            : `✗ ${testResult.message}`}
        </p>
      )}
    </div>
  );
}
