<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1cnd7LwHmSbjFr5CcLGDkLNv77gExY0GN

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Crie um arquivo `.env.local` na raiz do projeto (você pode copiar de `env.example`) e defina `GEMINI_API_KEY` com sua chave do Gemini
3. Run the app:
   `npm run dev`

### Se o `localhost` ficar carregando no Windows

Em alguns setups, `localhost` resolve primeiro para IPv6 (`::1`) e pode ficar pendurado. Se isso acontecer, abra `http://127.0.0.1:3000/` em vez de `http://localhost:3000/`.
