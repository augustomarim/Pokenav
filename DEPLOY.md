# Deploy do PokéNav

O frontend (React/Vite) vai para a **Vercel** e a API (Express/Prisma) para o **Render**. O banco continua no **Neon**.

## 1. API no Render

1. No Render, **New → Blueprint** e aponte para este repositório. O `render.yaml` cria o serviço `pokenav-api` (pasta `backend`).
2. Preencha as variáveis secretas que o Render pedir:
   - `DATABASE_URL`: a mesma URL do Neon do `backend/.env`.
   - `AUTH_SECRET`: um segredo novo e longo (por exemplo `openssl rand -base64 48`).
3. O build roda `prisma generate` e `prisma migrate deploy`; o start roda `npm start`.
4. Confira `https://<seu-servico>.onrender.com/health`. Deve responder `{"status":"ok"}`.

No plano gratuito o serviço dorme após 15 min sem uso. A primeira requisição depois disso leva uns 30–60 s.

## 2. Frontend na Vercel

1. Na Vercel, **Add New → Project**, escolha o repositório e defina **Root Directory = `frontend`**.
2. Se o nome do serviço no Render não for `pokenav-api`, troque a URL em `frontend/vercel.json` (regra `/api/:path*`).
3. Deploy. A Vercel repassa `/api/*` para o Render, então o frontend não precisa de CORS nem de variáveis de ambiente.

## Depois

- Novas migrations: basta fazer push; o build do Render aplica `migrate deploy`.
- `TRUST_PROXY=2` faz o limite de tentativas de login usar o IP real (Vercel → Render).
