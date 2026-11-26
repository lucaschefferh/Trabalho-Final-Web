import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md !p-10 text-center">
      <p className="eyebrow">Erro 404</p>
      <h1 className="mb-4 text-4xl">Página não encontrada</h1>
      <Link href="/" className="btn">Voltar ao cardápio</Link>
    </div>
  )
}
