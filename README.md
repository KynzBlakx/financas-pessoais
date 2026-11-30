# Finanças Pessoais

App de controle financeiro pessoal que roda no navegador e sincroniza dados na nuvem via Firebase. Não precisa de instalação, build ou banco de dados: os dados ficam no navegador e sincronizam automaticamente entre dispositivos.

## Recursos

- Receitas e despesas com data, valor, categoria, forma de pagamento e observações
- Compras no cartão de crédito separadas das demais despesas
- Compras parceladas com acompanhamento de parcela atual e total
- Assinaturas e contas recorrentes com início, fim opcional e geração automática mensal
- Categorias personalizáveis (nome, emoji e cor)
- Orçamento total e por categoria, com barras de progresso
- Visão geral com saldo do mês, saldo acumulado, taxa de poupança e gráficos
- Relatórios por categoria, evolução de 12 meses e resumo anual
- Busca, filtros e exportação CSV
- Backup/restauração em JSON
- Sincronização em tempo real com Firebase (opcional)
- Login com Google (1 clique)
- Tema claro, escuro ou automático
- Layout responsivo (desktop e celular)
- Versão desktop para Windows (Tauri)

## Cartão, parcelas e assinaturas

- **Forma de pagamento:** cada lançamento pode ser marcado como dinheiro, débito, crédito, PIX, transferência ou outro.
- **Cartão de crédito:** o painel mostra o total gasto no crédito no mês, separado das demais despesas. Use o filtro **Cartão de crédito** em Lançamentos para ver apenas essas compras.
- **Parcelas:** ao lançar uma compra parcelada, o app cria automaticamente uma entrada por mês com o marcador `(1/3)`, `(2/3)` etc. O filtro **Parceladas** isola essas compras.
- **Assinaturas:** cadastre contas recorrentes em **Assinaturas** com valor mensal, dia do mês, início e fim opcional. Os lançamentos são gerados a partir do mês de início, sem retroatividade.

## Como abrir

1. Dê dois cliques em **`iniciar.bat`**.
2. O app abre em `http://localhost:8080`.
3. Mantenha a janela do servidor aberta enquanto usa o app.

O `iniciar.bat` chama o `servidor.ps1`, um servidor local em PowerShell que não exige instalação nem permissões de administrador. Se o PowerShell estiver bloqueado na sua máquina, use qualquer servidor estático na pasta do projeto, por exemplo:

```bat
py -m http.server 8080
```

ou

```bat
npx serve -l 8080
```

> **Importante:** abra por `http://localhost:8080`, não com duplo clique no `index.html`.

## Configurar a sincronização (Firebase)

A sincronização usa Firebase (Firestore + Auth). É gratuita e funciona em qualquer domínio.

### Passo a passo

1. Acesse [console.firebase.google.com](https://console.firebase.google.com/) e crie um projeto (ex.: `Financas Pessoais`).
2. Em **Authentication → Sign-in method**, ative **Google**.
3. Em **Firestore Database**, crie um banco de dados (modo produção).
4. Em **Project Settings → General**, role até **Your apps** e clique em **</>** (Web).
5. Copie o objeto `firebaseConfig` exibido.
6. No app, abra **Configurações → Conta (Firebase)**, cole o JSON no campo de configuração e clique em **Salvar configuração**.
7. Clique em **Entrar com Google** e autorize a conta.

### Regras de segurança do Firestore

No Firebase Console, em **Firestore → Rules**, use:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /backups/{backupId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

Cada usuário só acessa seus próprios dados. O login com Google funciona em qualquer domínio.

### Problemas comuns

- **Erro de permissão**: verifique as regras de segurança do Firestore.
- **Login não abre**: libere pop-ups para o domínio.
- **Dados não sincronizam**: confira o status no rodapé da barra lateral e use **Configurações → Sincronizar agora**.

## Onde ficam os dados

- **No navegador:** `localStorage`, chave `financas.v1`.
- **Na nuvem:** Firestore, documento `users/{uid}`.
- **Backups:** coleção `users/{uid}/backups` no Firestore.
- **Exportação manual:** JSON completo ou CSV em **Configurações → Backup e dados**.

### Estratégia de sincronização

- Toda alteração é salva imediatamente no navegador.
- Se a conta estiver conectada, o envio acontece ~1,5 s depois da alteração.
- Alterações de outros dispositivos são aplicadas automaticamente em tempo real.
- Antes de apagar, importar ou carregar dados de exemplo com a conta conectada, uma cópia de segurança é criada na nuvem.

## Estrutura do projeto

```
index.html          Estrutura, ícones SVG e carregamento dos scripts
css/styles.css      Tema claro/escuro, layout e componentes
css/glass.css       Efeito glassmorphism
js/store.js         Dados, localStorage, cálculos, CSV e dados de exemplo
js/charts.js        Gráficos SVG (rosca e barras) sem bibliotecas
js/firebase.js      Firebase Auth + Firestore (sincronização em tempo real)
js/app.js           Interface, formulários, navegação e eventos
src-tauri/          Projeto Tauri v2 (versão desktop Windows)
desktop/electron/   Projeto Electron (alternativa desktop)
servidor.ps1        Servidor local em PowerShell
iniciar.bat         Atalho para abrir o app
README.md           Este arquivo
```

Não há dependências de build. A única requisição externa é o Firebase SDK (`gstatic.com`), usado para autenticação e sincronização.

## Formato dos dados

O backup JSON é versionado e independente de plataforma:

```json
{
  "app": "financas-pessoais",
  "version": 1,
  "updatedAt": "2026-11-27T12:00:00.000Z",
  "deviceId": "dev_...",
  "settings": { "theme": "light", "monthlyBudget": 4300 },
  "categories": [
    { "id": "cat_moradia", "name": "Moradia", "type": "despesa", "icon": "🏠", "color": "#6366f1" }
  ],
  "transactions": [
    {
      "id": "tx_...",
      "type": "despesa",
      "amount": 1500,
      "categoryId": "cat_moradia",
      "description": "Aluguel",
      "date": "2026-11-10",
      "notes": "",
      "createdAt": "2026-11-10T12:00:00.000Z",
      "updatedAt": "2026-11-10T12:00:00.000Z"
    }
  ],
  "budgets": { "cat_moradia": 1600 }
}
```

Valores monetários são números em reais. Datas de lançamento usam `AAAA-MM-DD`. O campo `updatedAt` é usado na detecção de conflitos.

## Versão Desktop (Windows)

O projeto inclui uma versão desktop para Windows usando **Tauri v2**, que empacota o app web como um programa nativo.

### Compilar

Pré-requisitos:
- Rust (rustup): https://rustup.rs/
- Tauri CLI: `cargo install tauri-cli`

```bash
cargo tauri build
```

Os instaladores serão gerados em:
- `src-tauri/target/release/bundle/nsis/` → `.exe` (instalador)
- `src-tauri/target/release/bundle/msi/` → `.msi`

### Desenvolvimento

```bash
cargo tauri dev
```

### Notas
- A versão desktop usa o mesmo código web (HTML/CSS/JS)
- A pasta `frontend/` é gerada automaticamente a partir dos arquivos do app web
- O Firebase Auth funciona via WebView2 no desktop
- Os dados são salvos localmente via localStorage (mesmo que no navegador)

## Portar para um programa Windows

A separação foi pensada para facilitar a portabilidade:

- **Interface:** `index.html`, `css/` e `js/app.js` podem rodar dentro de WebView2 (WinUI/WPF), Electron ou Tauri sem grandes mudanças.
- **Dados:** `js/store.js` concentra o modelo e as regras. Na versão desktop, troque o `localStorage` por um arquivo em `%APPDATA%\FinancasPessoais\financas.json`, mantendo o mesmo JSON e a mesma versão de esquema.
- **Firebase:** `js/firebase.js` usa o SDK compat. Em um app desktop, o fluxo de autenticação pode usar o navegador padrão (loopback) ou o WebView2 integrado.
- **Migração:** importe o JSON exportado pelo app web para começar a versão desktop com os mesmos dados.

## Privacidade

- Nenhum dado é enviado para servidores do desenvolvedor.
- O único destino externo é o Firebase (Firestore + Auth), quando você conecta sua conta.
- Cada usuário só acessa seus próprios dados (regras de segurança do Firestore).
- Não há anúncios, analytics ou rastreamento.
- Os dados podem ser apagados a qualquer momento pelo Firebase Console.

## Desenvolvimento

Não há etapa de build. Edite os arquivos e recarregue o navegador. Para validar a sintaxe dos scripts:

```bat
node --check js/store.js
node --check js/charts.js
node --check js/firebase.js
node --check js/app.js
```

Para testar a sincronização é necessário um projeto Firebase configurado; não há mock do Firestore no projeto.
