"use client";

import { useActionState, useState, useTransition } from "react";
import { adicionarAvulso, adicionarCartao, gerarMes, type Resultado } from "../actions";
import { CampoValor } from "./campo-valor";

const campo =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-accent";

type Aberto = "avulso" | "cartao" | null;

export function AcoesMes({ mes, categorias }: { mes: string; categorias: string[] }) {
  const [msg, setMsg] = useState<Resultado>({});
  const [gerando, startTransition] = useTransition();
  const [aberto, setAberto] = useState<Aberto>(null);

  const alternar = (qual: Exclude<Aberto, null>) => setAberto((a) => (a === qual ? null : qual));
  const concluir = (r: Resultado) => {
    if (r.ok) {
      setAberto(null);
      setMsg(r);
    }
    return r;
  };

  const [avulso, acaoAvulso, salvandoAvulso] = useActionState<Resultado, FormData>(
    async (prev, fd) => concluir(await adicionarAvulso(prev, fd)),
    {},
  );
  const [cartao, acaoCartao, salvandoCartao] = useActionState<Resultado, FormData>(
    async (prev, fd) => concluir(await adicionarCartao(prev, fd)),
    {},
  );

  const botao = (ativo: boolean) =>
    `rounded-lg px-4 py-2 text-sm ${ativo ? "vidro ring-1 ring-accent" : "vidro"}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={gerando}
          onClick={() => startTransition(async () => setMsg(await gerarMes(mes)))}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-on-accent disabled:opacity-60"
        >
          {gerando ? "Gerando..." : "Gerar contas do mês"}
        </button>
        <button type="button" onClick={() => alternar("avulso")} className={botao(aberto === "avulso")}>
          + Gasto avulso
        </button>
        <button type="button" onClick={() => alternar("cartao")} className={botao(aberto === "cartao")}>
          + Cartão novo
        </button>
      </div>

      {(msg.ok || msg.erro) && (
        <p className={`text-sm ${msg.erro ? "text-negative" : "text-muted"}`}>
          {msg.erro ?? msg.ok}
        </p>
      )}

      {aberto === "avulso" && (
        <form action={acaoAvulso} className="grid gap-3 rounded-xl vidro p-4 sm:grid-cols-4">
          <input type="hidden" name="mes" value={mes} />
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted">Descrição</span>
            <input name="nome" required placeholder="Ex.: Dentista" className={campo} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted">Categoria</span>
            <input name="categoria" list="categorias-avulso" placeholder="Outros" className={campo} />
            <datalist id="categorias-avulso">
              {categorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted">Valor</span>
            <CampoValor name="valor" required placeholder="0,00" className={campo} />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-4">
            <input type="checkbox" name="pago" defaultChecked /> Já está pago
          </label>
          {avulso.erro && <p className="text-sm text-negative sm:col-span-4">{avulso.erro}</p>}
          <div className="sm:col-span-4">
            <button type="submit" disabled={salvandoAvulso} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-on-accent disabled:opacity-60">
              {salvandoAvulso ? "Adicionando..." : "Adicionar"}
            </button>
          </div>
        </form>
      )}

      {aberto === "cartao" && (
        <form action={acaoCartao} className="grid gap-3 rounded-xl vidro p-4 sm:grid-cols-4">
          <input type="hidden" name="mes" value={mes} />
          <p className="text-sm text-muted sm:col-span-4">
            Entra na categoria Cartão, aparece todo mês e lembra você de conferir o valor da fatura.
          </p>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted">Nome do cartão</span>
            <input name="nome" required placeholder="Ex.: Inter (Tulio)" className={campo} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted">Dia de vencimento</span>
            <input name="dia_vencimento" inputMode="numeric" placeholder="1 a 31" className={campo} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted">Fatura deste mês</span>
            <CampoValor name="valor" placeholder="0,00" className={campo} />
          </label>
          {cartao.erro && <p className="text-sm text-negative sm:col-span-4">{cartao.erro}</p>}
          <div className="sm:col-span-4">
            <button type="submit" disabled={salvandoCartao} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-on-accent disabled:opacity-60">
              {salvandoCartao ? "Cadastrando..." : "Cadastrar cartão"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
