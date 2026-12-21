// Ficheiro: src/components/ProtectedRoute.jsx (VERSÃO FINAL E CORRIGIDA)

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

// ✅ 1. IMPORTAÇÃO CORRIGIDA: Alteramos 'useDeliveryProfile' para o nome correto 'useProfile'.
import { useProfile } from '../context/DeliveryProfileContext.jsx'; 


export default function ProtectedRoute({ children }) {
  // ✅ 2. USO CORRETO DO HOOK: Usamos o nome correto da função.
  const { profile, loading: profileLoading, isAuthenticated } = useProfile();

  // A sua lógica para o estado de carregamento está excelente!
  // Ela evita que a página de login apareça rapidamente antes do redirecionamento.
  if (profileLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        {/* ⚠️ "A verificar" é português de PORTUGAL (gerundismo com infinitivo).
            No Brasil se diz "Verificando". Soa estrangeiro justo na primeira
            tela que o entregador vê depois de abrir o app.
            ⚠️ O app do PARCEIRO ainda tem dois irmãos deste, não tocados aqui
            porque são outro repositório e outro deploy:
              inksa-restaurantes/src/components/MenuItemModal.jsx:104  "A carregar imagem..."
              inksa-restaurantes/src/pages/SettingsPage.jsx:695        "A guardar..." / "Guardar Alterações"
            ("Guardar" também é de Portugal — aqui é "Salvar".) */}
        <p className="text-lg font-medium text-gray-600">Verificando autenticação...</p>
      </div>
    );
  }

  // Após o carregamento, se não estiver autenticado, redireciona para o login.
  if (!isAuthenticated) { 
    return <Navigate to="/login" replace />; 
  }

  // Se tudo estiver certo, permite o acesso à rota protegida.
  return children ? children : <Outlet />;
}