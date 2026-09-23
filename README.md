# AI Interview Pro

Plataforma web para simulação de entrevistas profissionais com inteligência artificial. O projeto oferece entrevistas de RH, avaliações técnicas e testes práticos, com roteiro personalizado, análise individual das respostas e relatório final exportável em PDF.

## Sobre o desenvolvimento

O AI Interview Pro foi desenvolvido com uma abordagem de **engenharia assistida por IA**, combinando geração de código com análise técnica, validação, refatoração e decisões de produto realizadas por mim.

A inteligência artificial foi utilizada como ferramenta de apoio durante o desenvolvimento, enquanto minha atuação concentrou-se em transformar as sugestões geradas em uma aplicação funcional, sustentável e alinhada a um problema real. Isso incluiu:

- definição da experiência e das regras de negócio;
- elaboração e refinamento de prompts;
- integração com diferentes provedores de IA;
- revisão e adaptação do código gerado;
- otimização do consumo de tokens e do número de requisições;
- tratamento de erros, indisponibilidade e limites das APIs;
- manutenção da arquitetura, tipagem e fluxo da aplicação;
- validação técnica por meio de build e verificação do TypeScript.

O resultado representa uma aplicação prática de **IA generativa, engenharia de prompts e desenvolvimento de software**, demonstrando capacidade para conduzir um produto assistido por IA além da geração inicial de código: identificar limitações, revisar decisões, controlar custos, melhorar a confiabilidade e evoluir continuamente a solução.

## Decisões de arquitetura e IA

Uma das principais otimizações do projeto está na forma como as APIs são utilizadas. Em vez de realizar uma nova requisição após cada resposta do candidato, o sistema:

1. gera todo o roteiro da entrevista em uma única chamada;
2. apresenta as perguntas individualmente, preservando a experiência de conversa;
3. armazena as respostas localmente durante a sessão;
4. envia o conjunto completo apenas no encerramento;
5. recebe uma avaliação estruturada de toda a entrevista.

Essa estratégia reduz significativamente o consumo de tokens e a quantidade de chamadas, sem eliminar a experiência guiada para o usuário. A aplicação também possui tentativas automáticas para falhas temporárias e fallback entre modelos do Gemini quando o modelo principal está indisponível.

Os prompts foram estruturados para produzir respostas previsíveis e adequadas a cada modalidade de entrevista. O relatório utiliza saída estruturada para separar pontos fortes, pontos de melhoria, correções, recomendações, notas individuais e uma estimativa educacional de aprovação.

## Funcionalidades

- Configuração por cargo, senioridade, idioma e descrição da vaga.
- Entrevistas de RH, entrevistas técnicas e testes práticos.
- Quantidade configurável de perguntas ou desafios.
- Suporte ao Google Gemini e à OpenAI.
- Exibição de uma pergunta por vez, sem consumir uma requisição por resposta.
- Avaliação individual de cada pergunta e resposta.
- Correções e orientações personalizadas no relatório final.
- Pontuação por resposta, de 0 a 100.
- Estimativa de probabilidade de aprovação adequada à modalidade escolhida.
- Identificação de pontos fortes e pontos a melhorar.
- Exportação do relatório completo em PDF.
- Retentativas automáticas em falhas temporárias de API.
- Fallback entre modelos Gemini em períodos de alta demanda.

> A probabilidade de aprovação é uma estimativa educacional produzida a partir da simulação. Ela não representa garantia de contratação nem substitui a avaliação de um recrutador.

## Competências demonstradas

Este projeto reúne práticas relevantes para o desenvolvimento moderno de produtos com IA:

- engenharia de prompts orientada a resultados estruturados;
- integração e abstração de múltiplos provedores de modelos;
- otimização de contexto, tokens e chamadas de API;
- desenho de experiências conversacionais;
- processamento e validação de respostas em JSON;
- estratégias de retry, fallback e recuperação de falhas;
- desenvolvimento frontend com React e TypeScript;
- geração programática de documentos em PDF;
- evolução incremental e manutenção de código assistido por IA.

## Stack

- **Frontend:** React 19 e TypeScript.
- **Build:** Vite.
- **IA:** Google Gemini via `@google/genai` e OpenAI via Responses API.
- **Interface e animações:** Tailwind CSS e Framer Motion.
- **Relatórios:** jsPDF.
- **Persistência local:** Web Storage API.

## Como executar localmente

### 1. Instale as dependências

```bash
npm install
```

### 2. Configure uma chave de API

Você pode informar a chave diretamente na tela inicial ou criar um arquivo `.env.local` na raiz do projeto:

```env
GEMINI_API_KEY=sua_chave_aqui
# ou
OPENAI_API_KEY=sua_chave_aqui
```

### 3. Inicie o projeto

```bash
npm run dev
```

Acesse:

```text
http://127.0.0.1:3000/
```

O projeto utiliza `127.0.0.1` para evitar problemas de resolução IPv6 do `localhost` em alguns ambientes Windows.

## Scripts

- `npm run dev`: inicia o ambiente de desenvolvimento.
- `npm run build`: gera o build de produção.
- `npm run preview`: executa uma prévia do build.

## Variáveis de ambiente

- `GEMINI_API_KEY`: chave da API do Google Gemini.
- `OPENAI_API_KEY`: chave de projeto da OpenAI.

Para facilitar testes locais, a aplicação também aceita a chave pela interface e a mantém no `localStorage` do navegador.

> Em uma implantação pública, as chamadas devem passar por um backend. Chaves privadas nunca devem ser incorporadas ao bundle nem expostas diretamente no navegador.

## Estrutura do projeto

```text
components/   Telas, chat, configuração e relatório
services/     Integrações e estratégias dos provedores de IA
utils/        Parsing e transformação das respostas
public/       Recursos estáticos
```

## Limites das APIs

O funcionamento depende das cotas, disponibilidade e regras do provedor selecionado. Contas gratuitas podem possuir limites por minuto, por dia ou por quantidade de tokens.

O projeto reduz esse impacto utilizando poucas chamadas por entrevista, retentativas automáticas e modelos alternativos quando disponíveis. Ainda assim, limites de conta, saldo ou indisponibilidades prolongadas precisam ser resolvidos no painel do respectivo provedor.

## Evolução futura

- Transferir as integrações com IA para um backend seguro.
- Adicionar autenticação e histórico de entrevistas.
- Criar métricas de evolução do candidato ao longo do tempo.
- Permitir comparação entre diferentes vagas e níveis.
- Adicionar testes automatizados para parsing, prompts e fluxos críticos.
- Implementar observabilidade de consumo, latência e falhas dos modelos.

## Autoria e uso de IA

Projeto concebido, adaptado e evoluído por mim com apoio de ferramentas de inteligência artificial.

A IA participou como aceleradora de desenvolvimento. A definição do produto, a construção dos prompts, as decisões de arquitetura, as integrações, as otimizações de custo, a revisão técnica e a manutenção da solução fizeram parte da minha atuação no projeto.
