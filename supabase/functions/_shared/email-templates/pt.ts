// Brazilian Portuguese copy (D-088), matching the app's pt strings. Plain text only: the layout escapes it.
import { type CopyBook, optionalAction, optionalCode } from './copy.ts';

const IGNORE = 'Se você não pediu este email, pode ignorá-lo.';
const CODE = 'Ou digite este código no app:';

export const PT: CopyBook = {
  welcome: (v) => ({
    subject: 'Bem-vindo ao Travelist',
    heading: v.name ? `Bem-vindo ao Travelist, ${v.name}!` : 'Bem-vindo ao Travelist!',
    paragraphs: [
      'Sua conta está pronta. Escolha uma cidade para saber do que você precisa antes de ir, ' +
      'explorar as atrações e planejar um roteiro a pé.',
      'Salve seus lugares favoritos em listas de passeios e compartilhe-as com amigos.',
    ],
    action: optionalAction('Começar a explorar', v.appUrl),
    footnote: 'Você recebeu este email porque criou uma conta no Travelist.',
  }),
  signup: (v) => ({
    subject: 'Confirme sua conta Travelist',
    heading: 'Confirme seu email',
    paragraphs: ['Toque no botão para confirmar seu email e abrir o Travelist.'],
    action: optionalAction('Confirmar e abrir o Travelist', v.actionUrl),
    code: optionalCode(CODE, v.code),
    footnote: IGNORE,
  }),
  recovery: (v) => ({
    subject: 'Redefinir sua senha do Travelist',
    heading: 'Redefinir a senha',
    paragraphs: [
      'Recebemos um pedido para redefinir a senha da sua conta Travelist.',
      'Toque no botão para escolher uma nova senha. O link expira em 1 hora e só ' +
      'funciona uma vez.',
    ],
    action: optionalAction('Escolher nova senha', v.actionUrl),
    footnote: 'Se você não pediu para redefinir a senha, ignore este email: ela não muda.',
  }),
  magiclink: (v) => ({
    subject: 'Seu link de acesso ao Travelist',
    heading: 'Entrar no Travelist',
    paragraphs: ['Toque no link para entrar.'],
    action: optionalAction('Entrar', v.actionUrl),
    code: optionalCode(CODE, v.code),
    footnote: IGNORE,
  }),
  invite: (v) => ({
    subject: 'Você foi convidado para o Travelist',
    heading: 'Junte-se ao Travelist',
    paragraphs: [
      'Você foi convidado para criar uma conta no Travelist. Toque no botão para aceitar.',
    ],
    action: optionalAction('Aceitar o convite', v.actionUrl),
    footnote: IGNORE,
  }),
  email_change: (v) => ({
    subject: 'Confirme seu novo email no Travelist',
    heading: 'Confirme a alteração de email',
    paragraphs: [
      v.newEmail
        ? `Toque no botão para confirmar a alteração do seu email no Travelist para ${v.newEmail}.`
        : 'Toque no botão para confirmar a alteração do seu email no Travelist.',
    ],
    action: optionalAction('Confirmar a alteração', v.actionUrl),
    code: optionalCode(CODE, v.code),
    footnote: 'Se você não pediu esta alteração, ignore este email e seu email não muda.',
  }),
  reauthentication: (v) => ({
    subject: 'Seu código de confirmação do Travelist',
    heading: 'Confirme que é você',
    paragraphs: ['Digite este código no Travelist para continuar.'],
    code: optionalCode('Código:', v.code),
    footnote: IGNORE,
  }),
};
