import { Link } from 'react-router-dom';
import { InfoCircleOutlined } from '@ant-design/icons';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';

function EsqueciSenha() {
  return (
    <AuthLayout>
      <div className="flex flex-col">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-700">
          <InfoCircleOutlined />
        </span>

        <h2 className="mt-4 text-2xl font-bold text-gray-900 sm:text-3xl">
          Recuperação de senha
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          No primeiro acesso, profissionais utilizam a senha provisória
          recebida no cadastro e realizam a troca obrigatória ao entrar no
          sistema.
        </p>

        <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950">
          Caso tenha esquecido sua senha definitiva, procure a{' '}
          <strong>equipe Vac+</strong> para solicitar uma nova senha
          provisória. Após a redefinição, o próximo login exigirá novamente a
          criação de uma nova senha.
        </div>

        <Link
          to="/login"
          className="mt-6 w-full rounded-lg bg-emerald-300 py-3 text-center text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400"
        >
          Voltar para o login
        </Link>
      </div>
    </AuthLayout>
  );
}

export default EsqueciSenha;
