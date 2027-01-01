"use client";

import { NexLogLogo, NexLogX } from "@/components/brand";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "Senha deve ter ao menos 6 caracteres"),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      setError("E-mail ou senha incorretos.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh flex-1 grid-rows-[auto_1fr] bg-card lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      {/* Painel da marca: o X do logo em escala de fachada */}
      <div className="relative flex min-h-52 flex-col justify-between overflow-hidden bg-brand-ink p-6 text-white sm:p-10 lg:p-14">
        <NexLogX
          animado
          className="absolute -right-16 -bottom-24 h-72 w-auto lg:-right-32 lg:-bottom-24 lg:h-[78vh]"
        />
        <NexLogLogo className="relative h-10 self-start lg:h-14" />
        <p className="relative max-w-48 text-sm text-white/75 lg:max-w-xs lg:text-base">
          RotaScan
          <br />
          Jataí, GO
        </p>
      </div>

      <div className="flex items-start justify-center px-6 py-10 lg:items-center">
        <div className="w-full max-w-sm">
          <h1 className="mb-6 text-2xl font-bold tracking-tight">Entrar no RotaScan</h1>
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium">
                E-mail
              </Label>
              <Input
                className="h-12 md:h-11"
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="seu@email.com"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-medium">
                Senha
              </Label>
              <Input
                className="h-12 md:h-11"
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">{error}</p>
            )}

            <Button
              type="submit"
              className="mt-2 h-12 w-full text-base md:h-11"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
