const router = {
  replace: (url: string) => { document.body.dataset.redirect = url },
  push: (url: string) => { document.body.dataset.redirect = url },
}
export const useRouter = () => router
export const usePathname = () => '/'
