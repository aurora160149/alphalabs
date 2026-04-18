"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VALIDATION_LIMIT } from "@/lib/api-constants";
import { forumRequestJson } from "@/lib/forum-client";
import type { ForumAuthData, ForumAuthPanel } from "@/lib/forum-types";

type ForumAuthDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel: ForumAuthPanel;
  onPanelChange: (panel: ForumAuthPanel) => void;
  onLoggedIn: (data: ForumAuthData) => void | Promise<void>;
  onNotify: (message: string) => void;
};

/**
 * 登录 / 注册互斥弹窗：表单校验提示、提交中态、无障碍属性。
 */
export function ForumAuthDialog({
  open,
  onOpenChange,
  panel,
  onPanelChange,
  onLoggedIn,
  onNotify,
}: ForumAuthDialogProps) {
  const [loginAccount, setLoginAccount] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) {
    return null;
  }

  /**
   * 提交登录。
   */
  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await forumRequestJson<ForumAuthData>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account: loginAccount,
          password: loginPassword,
        }),
      });

      const data = result?.data;
      if (result?.code !== "OK" || !data?.token?.length || !data?.user?.id) {
        onNotify(result?.message ?? "登录失败");
        return;
      }

      setLoginPassword("");
      await onLoggedIn(data);
    } finally {
      setBusy(false);
    }
  }

  /**
   * 提交注册。
   */
  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await forumRequestJson<{ id: string }>("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: registerEmail,
          username: registerUsername,
          password: registerPassword,
        }),
      });

      if (result?.code !== "OK") {
        onNotify(result?.message ?? "注册失败");
        return;
      }

      const passwordPlain = registerPassword;
      setRegisterPassword("");

      const loginRes = await forumRequestJson<ForumAuthData>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account: registerEmail.trim(),
          password: passwordPlain,
        }),
      });
      const auth = loginRes?.data;
      if (loginRes?.code === "OK" && auth?.token?.length && auth?.user?.id) {
        setLoginAccount(registerEmail.trim());
        await onLoggedIn(auth);
        onNotify("注册成功，已自动登录");
        onOpenChange(false);
        return;
      }

      onNotify("注册成功，请手动登录");
      setLoginAccount(registerEmail.trim());
      onPanelChange("login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forum-auth-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        aria-label="关闭"
        onClick={() => onOpenChange(false)}
      />
      <div
        className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-2xl border border-slate-600/40 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl shadow-black/50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div className="flex flex-1 gap-1 rounded-lg bg-slate-950/70 p-1">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              variant={panel === "login" ? "default" : "ghost"}
              onClick={() => onPanelChange("login")}
            >
              登录
            </Button>
            <Button
              type="button"
              size="sm"
              className="flex-1"
              variant={panel === "register" ? "default" : "ghost"}
              onClick={() => onPanelChange("register")}
            >
              注册
            </Button>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="ml-2 shrink-0 text-slate-400 hover:text-slate-100"
            aria-label="关闭"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-5" />
          </Button>
        </div>

        <div className="px-5 pb-6 pt-5">
          {panel === "login" ? (
            <div>
              <h2 id="forum-auth-title" className="text-lg font-semibold tracking-tight text-slate-50">
                欢迎回来
              </h2>
              <p className="mt-1 text-sm text-slate-400">登录后可发帖、评论；令牌保存在本机浏览器。</p>
              <form className="mt-5 flex flex-col gap-4" onSubmit={(e) => void submitLogin(e)}>
                <div className="space-y-1.5">
                  <label htmlFor="forum-login-account" className="text-xs font-medium text-slate-400">
                    用户名或邮箱
                  </label>
                  <Input
                    id="forum-login-account"
                    value={loginAccount}
                    onChange={(e) => setLoginAccount(e.target.value)}
                    placeholder="输入用户名或邮箱"
                    required
                    autoComplete="username"
                    disabled={busy}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="forum-login-password" className="text-xs font-medium text-slate-400">
                    密码
                  </label>
                  <Input
                    id="forum-login-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="至少 8 位"
                    type="password"
                    required
                    minLength={VALIDATION_LIMIT.PASSWORD_MIN}
                    autoComplete="current-password"
                    disabled={busy}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      登录中…
                    </>
                  ) : (
                    "登录"
                  )}
                </Button>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500">
                还没有账号？
                <button
                  type="button"
                  className="ml-1 font-medium text-amber-400/95 underline-offset-2 hover:text-amber-300 hover:underline"
                  onClick={() => onPanelChange("register")}
                >
                  注册
                </button>
              </p>
            </div>
          ) : (
            <div>
              <h2 id="forum-auth-title" className="text-lg font-semibold tracking-tight text-slate-50">
                创建账号
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                用户名 {VALIDATION_LIMIT.USERNAME_MIN}–{VALIDATION_LIMIT.USERNAME_MAX} 字；密码至少{" "}
                {VALIDATION_LIMIT.PASSWORD_MIN} 位。
              </p>
              <form className="mt-5 flex flex-col gap-4" onSubmit={(e) => void submitRegister(e)}>
                <div className="space-y-1.5">
                  <label htmlFor="forum-reg-email" className="text-xs font-medium text-slate-400">
                    邮箱
                  </label>
                  <Input
                    id="forum-reg-email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="name@example.com"
                    type="email"
                    required
                    autoComplete="email"
                    disabled={busy}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="forum-reg-user" className="text-xs font-medium text-slate-400">
                    用户名
                  </label>
                  <Input
                    id="forum-reg-user"
                    value={registerUsername}
                    onChange={(e) => setRegisterUsername(e.target.value)}
                    placeholder="社区显示名"
                    required
                    minLength={VALIDATION_LIMIT.USERNAME_MIN}
                    maxLength={VALIDATION_LIMIT.USERNAME_MAX}
                    autoComplete="username"
                    disabled={busy}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="forum-reg-pass" className="text-xs font-medium text-slate-400">
                    密码
                  </label>
                  <Input
                    id="forum-reg-pass"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder={`至少 ${VALIDATION_LIMIT.PASSWORD_MIN} 位`}
                    type="password"
                    required
                    minLength={VALIDATION_LIMIT.PASSWORD_MIN}
                    autoComplete="new-password"
                    disabled={busy}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      提交中…
                    </>
                  ) : (
                    "提交注册"
                  )}
                </Button>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500">
                已有账号？
                <button
                  type="button"
                  className="ml-1 font-medium text-amber-400/95 underline-offset-2 hover:text-amber-300 hover:underline"
                  onClick={() => onPanelChange("login")}
                >
                  登录
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
