import { ReactNode } from 'react'
import Header from './Header'
import NavBottom from './NavBottom'
import HeroSection from './HeroSection'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="layout">
      <Header />
      <HeroSection />
      <main className="main-content">{children}</main>
      <NavBottom />
    </div>
  )
}
