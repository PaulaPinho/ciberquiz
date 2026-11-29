import type { GoldenRule, QuizQuestion } from '../types/quiz.ts';

export const QUIZ_TITLE = 'Cibersegurança e Privacidade: da Engenharia Social à Minimização de Dados';
export const QUIZ_SUBTITLE = '9º Ano · Tecnologias da Informação e Comunicação';
export const QUESTION_TIME_LIMIT_SECONDS = 120;

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    topic: 'Roubo de Contas e Falsos Códigos de Verificação',
    scenario: 'No chat do Instagram, um colega de turma envia-te a mensagem que está na imagem.',
    prompt: 'O que está tecnicamente a acontecer e como deves agir?',
    imageUrl: '/assets/aistudio/img_questao1_dd62d68b.png',
    imageAlt: 'Mensagem no chat do Instagram de um colega a pedir um código de verificação enviado por SMS',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'O teu colega indicou o teu número como contacto de recuperação de emergência, pelo que podes enviar o código em segurança.',
      },
      {
        id: 'b',
        text: 'A conta do colega foi comprometida e o atacante está a tentar aceder à tua própria conta através de redefinição de palavra-passe; nunca deves facultar o código e deves avisar o colega por outro canal.',
      },
      {
        id: 'c',
        text: 'O código é temporário e não contém palavras-passe, pelo que não acarreta riscos partilhá-lo desde que ele o apague logo a seguir.',
      },
      {
        id: 'd',
        text: 'Deves carregar no link que vem dentro da mensagem SMS para cancelar o telemóvel do colega.',
      },
    ],
    correctOptionId: 'b',
    explanation:
      'Trata-se de engenharia social: o atacante usa a conta comprometida de um conhecido para pedir o código de recuperação da tua própria conta. Nunca partilhes códigos SMS e confirma sempre por outro canal.',
  },
  {
    id: 2,
    topic: 'Manipulação de Imagens e Preservação da Prova Digital',
    scenario:
      'Um colega partilhou numa rede social uma fotografia tua adulterada num contexto humilhante, que começou a ser reencaminhada em grupos escolares.',
    prompt:
      'Para garantir a intervenção disciplinar ou legal adequada e salvaguardar os teus direitos digitais, qual é o primeiro procedimento técnico correto?',
    imageUrl: '/assets/aistudio/img_questao2_0bddd62f.png',
    imageAlt: 'Publicação numa rede social com fotografia adulterada num corredor escolar',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'Apagar imediatamente a tua própria conta na rede social para que o algoritmo remova a fotografia de circulação.',
      },
      {
        id: 'b',
        text: 'Pedir aos colegas do grupo para continuarem a reenviar a imagem para servirem de testemunhas na escola.',
      },
      {
        id: 'c',
        text: 'Registar a prova digital (captura de ecrã integral onde conste o URL, o identificador do perfil e a data/hora), denunciar a publicação na plataforma e reportar a um adulto responsável/direção da escola.',
      },
      {
        id: 'd',
        text: 'Descarregar a imagem e publicá-la numa pasta partilhada pública para demonstrar aos professores a adulteração.',
      },
    ],
    correctOptionId: 'c',
    explanation:
      'Antes de a publicação ser removida, é essencial preservar a prova digital completa (URL, perfil, data e hora), denunciar na plataforma e reportar imediatamente a um adulto responsável ou à direção da escola.',
  },
  {
    id: 3,
    topic: 'Fugas de Dados e Reutilização de Palavras-Passe',
    scenario:
      'O Tiago tem uma palavra-passe complexa (T!4g0_2024#), mas usa-a simultaneamente no email escolar, nas redes sociais e num fórum de jogos online. O fórum de jogos sofreu um ataque informático e a base de dados de utilizadores foi exposta na Internet.',
    prompt: 'Porque é que as outras contas do Tiago ficaram em risco imediato?',
    imageUrl: '/assets/questions/q3_login.jpg',
    imageAlt: 'Caixa de início de sessão com campos de credenciais e botão Log In',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'Porque os atacantes conseguem decifrar qualquer palavra-passe que contenha o ano corrente no seu texto.',
      },
      {
        id: 'b',
        text: 'Porque a exposição no fórum cancela automaticamente os certificados de segurança de todas as aplicações associadas ao email.',
      },
      {
        id: 'c',
        text: 'Porque o atacante consegue aceder ao computador do Tiago através da palavra-passe do jogo, mesmo estando desligado.',
      },
      {
        id: 'd',
        text: 'Porque os atacantes utilizam ferramentas automáticas para testar o mesmo par email/palavra-passe noutros serviços conhecidos (credential stuffing).',
      },
    ],
    correctOptionId: 'd',
    explanation:
      'A reutilização de credenciais permite ataques automáticos de credential stuffing: listas de emails e palavras-passe expostas são testadas em massa noutros serviços. Cada conta deve ter uma palavra-passe única.',
  },
  {
    id: 4,
    topic: 'Privacidade Móvel e o Princípio da Minimização de Dados',
    scenario:
      'Instalas uma aplicação gratuita de edição de fotografia para telemóvel. Ao ser configurada, a aplicação solicita as seguintes permissões: câmara, galeria de fotografias, localização exata em segundo plano e identificador de publicidade do dispositivo.',
    prompt: 'Tendo em conta o princípio da minimização de dados e os riscos de segurança:',
    imageUrl: '/assets/aistudio/img_questao4_35764bac.png',
    imageAlt: 'Definições de permissões da aplicação Lightroom no telemóvel com Fotografias, Câmara e Identificador de Publicidade',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'Deves autorizar apenas o acesso à galeria/câmara durante a utilização e revogar a localização em segundo plano e os identificadores de rastreio publicitário.',
      },
      {
        id: 'b',
        text: 'Deves aceitar todas, porque qualquer aplicação de fotografia necessita de saber onde a fotografia foi tirada para a catalogar.',
      },
      {
        id: 'c',
        text: 'Podes aceitar, desde que a aplicação tenha sido descarregada da loja oficial, pois todas as lojas validam que as permissões não recolhem dados privados.',
      },
      {
        id: 'd',
        text: 'Deves recusar o acesso à galeria de fotografias, devendo a aplicação guardar as imagens numa pasta pública sem permissões.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'O princípio do privilégio mínimo e da minimização de dados dita que só devemos conceder as permissões estritamente necessárias ao funcionamento da aplicação durante o seu uso.',
  },
  {
    id: 5,
    topic: 'Inteligência Artificial Generativa e Vozes Clonadas (Deepfakes)',
    scenario:
      'Recebes um áudio partilhado num grupo escolar em que a voz de um professor parece anunciar o cancelamento de um teste importante, mas a entoação soa ligeiramente metálica e o anúncio não foi feito no canal oficial da escola.',
    prompt: 'Perante o impacto de ferramentas de Inteligência Artificial generativa:',
    imageUrl: '/assets/aistudio/img_questao5_5b4c9804.png',
    imageAlt: 'Conversa de grupo escolar Turma 9ºB com uma mensagem de voz suspeita recebida',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'O áudio é autêntico, pois a voz humana não pode ser clonada com recurso a modelos computacionais.',
      },
      {
        id: 'b',
        text: 'Pode tratar-se de um áudio sintético (deepfake voice); a ação correta é não o redistribuir e validar a informação diretamente na plataforma oficial da escola.',
      },
      {
        id: 'c',
        text: 'Deves descarregar o áudio e enviá-lo para todos os colegas para que todos possam votar se acham a voz verdadeira ou falsa.',
      },
      {
        id: 'd',
        text: 'Deves responder na mesma conversa exigindo saber quem gerou a inteligência artificial.',
      },
    ],
    correctOptionId: 'b',
    explanation:
      'Modelos de IA generativa conseguem clonar vozes com poucos segundos de amostra. Nunca reencaminhes conteúdos suspeitos e confirma sempre nos canais oficiais da escola.',
  },
  {
    id: 6,
    topic: 'Autenticação Segura: Códigos SMS vs. Chaves Criptográficas',
    scenario:
      'O Rui ativou a autenticação de dois fatores na sua conta através de SMS. Uma empresa de cibersegurança recomendou-lhe mudar o método para uma aplicação autenticadora (ex.: Google Authenticator).',
    prompt: 'Qual é a principal justificação técnica para esta recomendação?',
    imageUrl: '/assets/aistudio/img_questao6_98bdf19b.png',
    imageAlt: 'Mensagem SMS com código de segurança do segundo fator de autenticação (2FA) da conta Google',
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    options: [
      {
        id: 'a',
        text: 'As aplicações autenticadoras funcionam sem ligação à Internet e os códigos SMS demoram mais tempo a chegar.',
      },
      {
        id: 'b',
        text: 'A SMS apenas pede a palavra-passe uma vez, enquanto a aplicação exige duas palavras-passe diferentes.',
      },
      {
        id: 'c',
        text: 'Os códigos por SMS são vulneráveis a ataques de clonagem de cartão/redirecionamento de linha (SIM swapping) e interceção em trânsito.',
      },
      {
        id: 'd',
        text: 'O número de telemóvel muda frequentemente, invalidando o acesso à conta.',
      },
    ],
    correctOptionId: 'c',
    explanation:
      'As mensagens SMS viajam pela rede móvel sem encriptação forte e podem ser desviadas por ataques de SIM swapping. As aplicações autenticadoras geram códigos criptográficos localmente no dispositivo.',
  },
];

export const GOLDEN_RULES: GoldenRule[] = [
  {
    index: '01',
    title: 'Confirmar sempre por canal independente',
    detail: 'Antes de partilhar códigos ou acreditar em áudios e mensagens urgentes, confirma diretamente por outro meio oficial.',
  },
  {
    index: '02',
    title: 'Palavras-passe únicas e apps autenticadoras',
    detail: 'Evita reutilizar palavras-passe entre serviços e protege as contas importantes com aplicações autenticadoras (2FA).',
  },
  {
    index: '03',
    title: 'Princípio do privilégio mínimo',
    detail: 'Menos permissões significa mais segurança: autoriza apenas o acesso indispensável durante a utilização da aplicação.',
  },
];
