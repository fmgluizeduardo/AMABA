// Textos da página Ajuda.
import type { ReactNode } from 'react';
import { LifeBuoy, ShieldCheck } from 'lucide-react';
import { useApp } from './core';

type Topic = [title: string, content: ReactNode];
const steps = (...list: string[]) => (
  <ol>
    {list.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ol>
);
const driver: Topic[] = [
  [
    'Instalar no Android',
    steps(
      'Abra o site no Chrome.',
      'Toque nos três pontos, no alto à direita.',
      'Toque em “Instalar aplicativo” ou “Adicionar à tela inicial” e confirme.',
    ),
  ],
  [
    'Instalar no iPhone',
    <>
      {steps(
        'Abra o site no Safari.',
        'Toque em Compartilhar (o quadrado com a seta para cima).',
        'Toque em “Adicionar à Tela de Início” e confirme.',
        'Abra pelo ícone novo e entre com seu e-mail e senha.',
      )}
      <p>
        O app instalado guarda a entrada separada do Safari. Por isso é preciso entrar de novo na primeira
        vez.
      </p>
    </>,
  ],
  [
    'Deixar o alarme funcionando',
    <>
      {steps(
        'Em Configurações, ligue “Alarmes e avisos com o app fechado” e permita as notificações.',
        'Em Alarmes, toque em “Testar” e confira o volume. No iPhone, desligue o modo silencioso.',
        'Com o app aberto, a sirene toca e a tela fica vermelha. Com o app fechado, chega uma notificação.',
      )}
      <p>
        Com o app fechado, o som é o de notificação do próprio celular. Modo silencioso, economia de bateria
        e falta de sinal podem atrasar ou impedir o aviso. O alarme ajuda, mas não substitui a sua atenção.
      </p>
    </>,
  ],
  [
    'Acionar um alarme',
    steps(
      'Pare o carro em local seguro.',
      'Toque no botão vermelho Alarme.',
      'Escolha o local. “Curva do Aeroporto” já vem marcada.',
      'Escolha o tipo de risco e toque em “Disparar alarme”.',
    ),
  ],
  [
    'Responder e encerrar um alarme',
    <>
      <p>
        Quando a sirene tocar, responda “Estou saindo do local” ou “Não estou no local”. A resposta fica
        registrada com data e horário. Quando o risco acabar, abra o alarme e toque em “Local liberado”. Sem
        isso, ele se encerra sozinho em 30 minutos.
      </p>
    </>,
  ],
  [
    'Convidar outro motorista',
    <p key="c">
      Abra o Menu, toque em “Convidar motorista” e envie o link. A pessoa preenche a ficha e aguarda. Só um
      administrador pode liberar a entrada.
    </p>,
  ],
  [
    'Denunciar, sugerir ou reclamar',
    <p key="d">
      Abra “Denúncias e sugestões” e toque em “Novo relato”. Você recebe um protocolo e acompanha a resposta
      na mesma página. Só você e os administradores veem o relato.
    </p>,
  ],
  [
    'Mudar meus dados ou minha senha',
    <p key="m">
      Seus dados só podem ser alterados por um administrador: abra seu perfil e toque em “Pedir correção”. A
      senha você mesmo troca em Configurações. Se esqueceu, peça uma senha provisória a um administrador.
    </p>,
  ],
  [
    'Conversar e publicar',
    <p key="p">
      Em Conversas você envia texto, foto, áudio e localização para grupos ou pessoas. No Mural ficam os
      avisos. Em Agenda e Ações você marca reuniões e confirma presença.
    </p>,
  ],
];
const manager: Topic[] = [
  [
    'Aprovar ou recusar um cadastro',
    steps(
      'Abra Administração e a aba Pendentes.',
      'Toque no motorista e compare a selfie, o nome e o print da Uber.',
      'Toque em “Aprovar entrada”, ou em “Recusar ou pedir correção” e escreva o motivo.',
      'Quem recebe um pedido de correção lê o motivo, ajusta e envia de novo.',
    ),
  ],
  [
    'Cadastrar um motorista você mesmo',
    steps(
      'Em Administração, toque em “Cadastrar motorista”.',
      'Preencha a ficha e inclua a selfie e o print.',
      'Copie a senha provisória e envie ao motorista. Ele cria a própria senha no primeiro acesso.',
    ),
  ],
  [
    'Suspender ou remover',
    <p key="s">
      Suspender bloqueia o acesso na hora e não apaga nada. Remover apaga a ficha, as fotos, as mensagens e
      as publicações. Alarmes, relatos e registros permanecem com o nome da pessoa.
    </p>,
  ],
  [
    'Criar outro administrador ou moderador',
    <p key="o">
      Abra a ficha do motorista, toque em “Editar ficha e nível de acesso” e escolha o nível. Tenha ao menos
      dois administradores. Moderadores cuidam do mural e dos grupos, mas não aprovam cadastros.
    </p>,
  ],
  [
    'Consultar quem fez o quê',
    <p key="q">
      A aba Registros mostra entradas, cadastros, alarmes, relatos e exclusões, com nome, data, horário, IP
      e aparelho. “Baixar planilha” gera um arquivo que abre no Excel.
    </p>,
  ],
];
function Topics({ list }: { list: Topic[] }) {
  return (
    <div className="surface topic-list">
      {list.map(([title, content]) => (
        <details key={title}>
          <summary>{title}</summary>
          <div>{content}</div>
        </details>
      ))}
    </div>
  );
}
export function Help() {
  const { data } = useApp();
  return (
    <section className="single wide-single">
      <h2 className="help-title">
        <LifeBuoy size={22} />
        Como usar
      </h2>
      <Topics list={driver} />
      {data.me.role === 'admin' && (
        <>
          <h2 className="help-title">
            <ShieldCheck size={22} />
            Para administradores
          </h2>
          <Topics list={manager} />
        </>
      )}
    </section>
  );
}
