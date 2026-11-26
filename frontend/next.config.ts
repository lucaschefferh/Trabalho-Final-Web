import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // O cache em disco do Turbopack no `next dev` ficava preso ao CSS antigo: o Tailwind roda por um loader e o
  // Turbopack não invalida o resultado quando o globals.css ou as classes mudam. Resultado: telas sem estilo
  // (texto branco sobre fundo inexistente) mesmo após reiniciar. Em desenvolvimento, melhor recompilar sempre.
  experimental: { turbopackFileSystemCacheForDev: false },
  // Tailwind v4 é processado por este loader (o template não usa postcss.config).
  turbopack: {
    rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } },
  },
  // Em modo real, /api/* é repassado ao NestJS (mesma origem => cookie httpOnly do refresh funciona).
  // Com NEXT_PUBLIC_USE_MOCKS=true o MSW intercepta no navegador antes de a requisição chegar aqui.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.API_PROXY ?? 'http://localhost:3000'}/:path*` }]
  },
}

export default nextConfig
