import type { Metadata } from 'next';
import { Archivo, Lato, Source_Code_Pro } from 'next/font/google';
import { ChatWidget } from '@/components/chat/ChatWidget';
import './globals.css';

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-archivo',
  display: 'swap',
});

const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-lato',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['600'],
  variable: '--font-source-code-pro',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Taller Motor Norte — Mecánica honesta en Barrio Colombia, Medellín',
  description:
    'Cotización clara antes de empezar y seguimiento en vivo desde tu celular en Barrio Colombia, Medellín. Agenda tu cita en menos de un minuto.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-CO"
      className={`${archivo.variable} ${lato.variable} ${sourceCodePro.variable}`}
    >
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col">
        {children}
        <ChatWidget />
      </body>
    </html>
  );
}
