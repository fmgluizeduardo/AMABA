// Janela do convite pessoal.
import { Copy, RefreshCw, Send } from 'lucide-react';
import { copy, useApp } from './core';
import { Modal } from './shared';

/** Convite pessoal: qualquer motorista aprovado pode usar quantas vezes quiser. */
export function Invite() {
  const { data, open, change, toast, working } = useApp();
  const code = data.me.inviteCode;
  const link = `${location.origin}/?convite=${code}`;
  const text = `Olá! Quero convidar você para o Motora Barretos, a comunidade privada dos motoristas de aplicativo. Preencha o cadastro completo neste link: ${link}\nTenha em mãos o print do seu perfil público da Uber. Um administrador confere os dados antes de liberar a entrada.`;
  return (
    <Modal title="Convidar motorista" close={() => open(null)} small>
      <div className="invite-box">
        <p className="secondary">
          Convide quem você conhece e confia. A entrada só é liberada depois que um administrador aprova o
          cadastro, e seu nome fica registrado como quem convidou.
        </p>
        <code>{code || 'Gerando...'}</code>
        <a
          className="button wide"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Send size={18} />
          Enviar pelo WhatsApp
        </a>
        <button className="button ghost wide" onClick={() => void copy(link, toast, 'Link copiado')}>
          <Copy size={18} />
          Copiar link
        </button>
        <button
          className="subtle-link"
          disabled={working}
          onClick={async () => {
            if (await change({ op: 'newInvite' })) toast('Convite novo criado. O anterior não vale mais.');
          }}
        >
          <RefreshCw size={15} />
          Cancelar este convite e criar outro
        </button>
      </div>
    </Modal>
  );
}
