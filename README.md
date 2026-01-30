<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# AI Interview Pro

Aplicação web para **simular entrevistas de emprego com IA** (Gemini), com perguntas guiadas, feedback durante a conversa e **relatório final** com pontos fortes, pontos fracos e sugestões de melhoria — incluindo opção de exportação.

> **Autoria**: projeto desenvolvido integralmente por mim.

## Funcionalidades

- **Configuração da entrevista**: cargo, nível, idioma, tipo (perguntas / modo teste) e quantidade de questões.
- **Chat de entrevista**: conversa com o entrevistador (IA) seguindo regras de uma pergunta por vez + feedback a cada resposta.
- **Relatório final**: geração de feedback estruturado (JSON) ao final da entrevista.
- **Exportação**: geração de PDF do feedback (quando disponível na UI).

## Stack

- **Frontend**: React `19.2.4`, TypeScript `~5.8.2`, Vite `6.2.x`
- **IA**: Gemini via `@google/genai` (`^1.38.0`)
- **UI/Animações**: Framer Motion (`^11.11.17`)
- **PDF**: jsPDF (`^4.0.0`)

## Requisitos

- **Node.js** (recomendado: versão LTS)

## Como rodar localmente

1. Instale as dependências:

```bash
npm install
```

2. Crie um arquivo `.env.local` na raiz do projeto (você pode copiar de `env.example`) e defina sua chave:

```bash
GEMINI_API_KEY=sua_chave_aqui
```

3. Rode em modo desenvolvimento:

```bash
npm run dev
```

4. Abra no navegador:

- **`http://127.0.0.1:3000/`**

> Observação (Windows): este projeto força o host `127.0.0.1` no Vite para evitar casos em que `localhost` resolve para IPv6 (`::1`) e a página fica “carregando”.

## Build e preview

```bash
npm run build
npm run preview
```

## Variáveis de ambiente

- **`GEMINI_API_KEY`**: chave da API do Gemini.

> Dica: a aplicação também permite informar a chave via interface e persistir no `localStorage` do navegador (útil para quem não quer configurar `.env.local`).

## Limites (free tier)

Se você usar uma chave no **free tier**, o Gemini aplica **limite de requisições por minuto** (ex.: ~20 req/min). Nesse caso, a UI pode mostrar mensagens como **“You exceeded your current quota… Please retry in 59s”** — basta **aguardar** e tentar novamente, ou usar uma chave/projeto com **billing** habilitado para aumentar limites.

## Estrutura do projeto

- **`components/`**: telas e componentes (configuração, chat, relatório, layout).
- **`services/`**: integração com o Gemini (`geminiService.ts`).
- **`utils/`**: utilitários de parsing/transformação de dados.
- **`public/`**: assets estáticos.

## Scripts

- **`npm run dev`**: ambiente de desenvolvimento (Vite)
- **`npm run build`**: build de produção
- **`npm run preview`**: preview local do build
