"use client";

import type { FormEvent } from "react";
import { useState } from "react";

type RequestResult = {
  status: string;
  duration: string;
  success: string;
};

async function requestApi(path: string, init?: RequestInit): Promise<RequestResult> {
  const startedAt = performance.now();

  try {
    const response = await fetch(path, {
      ...init,
      credentials: "include",
    });
    let success = "không có";

    try {
      const body: unknown = await response.json();
      if (typeof body === "object" && body !== null && "success" in body) {
        success = typeof body.success === "boolean" ? String(body.success) : "không phải boolean";
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
      success = "không thể đọc";
    }

    return {
      status: String(response.status),
      duration: `${Math.round(performance.now() - startedAt)} ms`,
      success,
    };
  } catch (error) {
    if (!(error instanceof TypeError)) {
      throw error;
    }

    return {
      status: "không có phản hồi",
      duration: `${Math.round(performance.now() - startedAt)} ms`,
      success: "không có",
    };
  }
}

function Result({ result }: { result: RequestResult | null }) {
  if (!result) {
    return null;
  }

  return (
    <p>
      HTTP: {result.status}; Thời gian: {result.duration}; success: {result.success}
    </p>
  );
}

export default function Home() {
  const [infoResult, setInfoResult] = useState<RequestResult | null>(null);
  const [loginResult, setLoginResult] = useState<RequestResult | null>(null);
  const [logoutResult, setLogoutResult] = useState<RequestResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function checkInfo() {
    setInfoResult(await requestApi("/api/v1/getinfo"));
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const username = formData.get("username");
    const password = formData.get("password");

    if (typeof username !== "string" || typeof password !== "string") {
      return;
    }

    setIsSubmitting(true);
    try {
      setLoginResult(
        await requestApi("/api/v1/login", {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({ username, password }),
        }),
      );
    } finally {
      form.reset();
      setIsSubmitting(false);
    }
  }

  async function logout() {
    setLogoutResult(
      await requestApi("/api/v1/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }),
    );
  }

  return (
    <main>
      <section>
        <button type="button" onClick={checkInfo}>
          Gọi /api/v1/getinfo
        </button>
        <Result result={infoResult} />
      </section>

      <section>
        <form onSubmit={submitLogin}>
          <label>
            Username
            <input name="username" type="text" autoComplete="username" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button type="submit" disabled={isSubmitting}>
            Đăng nhập
          </button>
        </form>
        <Result result={loginResult} />
      </section>

      <section>
        <button type="button" onClick={logout}>
          Đăng xuất
        </button>
        <Result result={logoutResult} />
      </section>
    </main>
  );
}
