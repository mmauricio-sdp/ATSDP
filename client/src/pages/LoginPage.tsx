import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import { TriangleAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { ApiError } from '../lib/api'
import Logo from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'

const missingClientId = !import.meta.env.VITE_GOOGLE_CLIENT_ID

function TruckOnRoad() {
  return (
    <svg
      viewBox="0 0 800 900"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141416" />
          <stop offset="0.55" stopColor="#3a1c22" />
          <stop offset="1" stopColor="#b3202a" />
        </linearGradient>
        <radialGradient id="sun">
          <stop offset="0" stopColor="#fff0e0" />
          <stop offset="1" stopColor="#f0454d" />
        </radialGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ff5a5f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff5a5f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cargo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9141e" />
          <stop offset="1" stopColor="#ef4b55" />
        </linearGradient>
        <linearGradient id="speed" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e5262f" stopOpacity="0" />
          <stop offset="1" stopColor="#e5262f" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3d6" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2b2f" />
          <stop offset="1" stopColor="#111113" />
        </linearGradient>
      </defs>

      <rect width="800" height="900" fill="url(#sky)" />

      <g className="sunrise">
        <circle cx="560" cy="690" r="300" fill="url(#glow)" />
        <circle cx="560" cy="690" r="105" fill="url(#sun)" />
      </g>

      {/* Cerros lejanos en gris */}
      <path d="M0 720 L90 672 L190 716 L300 650 L420 712 L540 664 L660 710 L800 668 V780 H0Z" fill="#2a2a2e" opacity="0.8" />
      <path d="M0 748 L120 708 L240 744 L380 696 L520 742 L680 704 L800 740 V780 H0Z" fill="#1c1c1f" />

      {/* Carretera */}
      <rect y="764" width="800" height="136" fill="url(#asphalt)" />
      <rect y="764" width="800" height="3" fill="#9aa3a9" opacity="0.7" />
      <g fill="#ffffff" opacity="0.75">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={-30 + i * 130} y="834" width="70" height="6" rx="3" />
        ))}
      </g>
      <rect y="880" width="800" height="3" fill="#e5262f" opacity="0.9" />

      {/* Camión */}
      <g transform="translate(330 614)">
        <g className="truck-drive">
          <ellipse cx="230" cy="154" rx="215" ry="7" fill="#000" opacity="0.45" />

          {/* Haz de luz */}
          <path d="M424 98 L800 70 V150 L424 106Z" fill="url(#beam)" />

          {/* Líneas de velocidad */}
          <g fill="url(#speed)">
            <rect x="-250" y="30" width="300" height="9" rx="4.5" />
            <rect x="-210" y="52" width="250" height="12" rx="6" />
            <rect x="-290" y="80" width="340" height="9" rx="4.5" />
            <rect x="-170" y="104" width="220" height="6" rx="3" />
          </g>
          <circle cx="-60" cy="14" r="5" fill="#e5262f" />

          {/* Remolque */}
          <polygon points="72,14 292,14 292,112 44,112" fill="url(#cargo)" />
          <polygon points="172,14 252,14 204,112 124,112" fill="#ffffff" />
          <rect x="292" y="14" width="14" height="98" rx="4" fill="#9aa3a9" />

          {/* Chasis */}
          <rect x="44" y="112" width="384" height="12" rx="3" fill="#3d3d41" />
          <path d="M-20 124 H300" stroke="#e5262f" strokeWidth="4" strokeLinecap="round" />

          {/* Cabina */}
          <path d="M306 14 H356 C392 14 414 38 422 72 L430 112 H306Z" fill="#ffffff" />
          <path d="M318 6 C350 -2 392 6 424 30" fill="none" stroke="#e5262f" strokeWidth="5" strokeLinecap="round" />
          <path d="M366 28 L406 38 C412 46 414 56 414 66 H366Z" fill="#8c98a0" />
          <path d="M376 32 L396 36 L380 66 H370Z" fill="#c4ccd1" opacity="0.7" />
          <g stroke="#9aa3a9" strokeWidth="3" strokeLinecap="round">
            <path d="M396 84 H424" />
            <path d="M396 93 H426" />
          </g>
          <rect x="420" y="98" width="10" height="8" rx="3" fill="#fff3d6" />
          <path d="M346.6 112 A30 30 0 0 1 397.4 112" fill="none" stroke="#e5262f" strokeWidth="4" strokeLinecap="round" />

          {/* Ruedas */}
          {[110, 168, 372].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="128" r="24" fill="#16161a" />
              <circle cx={cx} cy="128" r="12" fill="#9aa3a9" />
              <circle cx={cx} cy="128" r="4" fill="#3d3d41" />
            </g>
          ))}
        </g>
      </g>
    </svg>
  )
}

export default function LoginPage() {
  const { user, loginWithGoogle } = useAuth()
  const { theme } = useTheme()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleCredential(credential?: string) {
    if (!credential) {
      setError('Google no devolvió tu credencial. Inténtalo de nuevo.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await loginWithGoogle(credential)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos conectar con el servidor. Revisa tu conexión.')
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col lg:grid lg:h-full lg:grid-cols-[1.1fr_1fr]">
      {/* Banner superior en móvil / Columna izquierda en desktop */}
      <section className="relative flex h-64 shrink-0 flex-col justify-start overflow-hidden p-6 sm:h-72 lg:h-full lg:p-12">
        <TruckOnRoad />

        {/* Toggle de tema posicionado sobre la ilustración en móvil */}
        <div className="absolute right-4 top-4 z-20 lg:hidden">
          <ThemeToggle />
        </div>

        <div className="relative z-10 text-white">
          <h1 className="max-w-md pr-24 text-3xl font-extrabold leading-tight tracking-tight sm:pr-0 sm:text-4xl lg:text-5xl">
            DocuLink ATS
          </h1>
          <p className="mt-2 max-w-sm text-sm text-red-100 opacity-90 sm:text-base lg:mt-4 lg:text-lg">
           Gestiona tus vacantes y postulantes en un solo lugar.
          </p>
        </div>
      </section>

      {/* Formulario de Login: Tarjeta redondeada superpuesta en móvil */}
      <section className="relative z-10 -mt-6 flex flex-1 items-center justify-center rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-slate-900 lg:mt-0 lg:rounded-none lg:shadow-none">
        {/* Toggle de tema en su posición original para desktop */}
        <div className="hidden lg:block lg:absolute lg:right-4 lg:top-4">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-sm">
          <Logo size="lg" />
          <h2 className="mt-8 text-2xl font-extrabold tracking-tight lg:mt-10">Accede al portal</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Continúa con tu correo corporativo
          </p>

          <div className="mt-8 min-h-[44px]">
            {missingClientId ? (
              <p role="alert" className="rounded-xl border border-sun-300 bg-sun-50 p-3 text-sm text-sun-900 dark:border-sun-700 dark:bg-sun-950/40 dark:text-sun-200">
                Falta configurar <code className="font-semibold">VITE_GOOGLE_CLIENT_ID</code> en <code>client/.env</code>.
              </p>
            ) : (
              <div className={busy ? 'pointer-events-none opacity-60' : ''}>
                <GoogleLogin
                  key={theme}
                  onSuccess={(res) => void handleCredential(res.credential)}
                  onError={() => setError('No se pudo abrir el acceso con Google. Permite las ventanas emergentes e inténtalo de nuevo.')}
                  theme={theme === 'dark' ? 'filled_black' : 'outline'}
                  shape="pill"
                  size="large"
                  text="continue_with"
                  width={320}
                />
              </div>
            )}
          </div>

          {busy && (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400" role="status">
              Verificando tu cuenta...
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <p className="mt-10 text-xs text-slate-500 dark:text-slate-400">
            Si no puedes acceder, comunícate con el área de Sistemas.
          </p>
        </div>
      </section>
    </div>
  )
}