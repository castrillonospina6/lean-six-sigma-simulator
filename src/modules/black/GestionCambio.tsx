import { useState } from 'react'
import { Feedback, Formula, Panel, Quiz, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard } from '../../components/SortingBoard'
import { DialogueView } from '../../engines/roleplay/Dialogue'
import { useDialogue, type DScene, type Meter } from '../../engines/roleplay/useDialogue'

const STAKE = [
  { id: 'gerente', text: 'Gerente de planta: patrocina el proyecto y decide el presupuesto', answer: 'gestionar', why: 'Mucho poder y mucho interés: involucrarlo en decisiones clave.' },
  { id: 'jefeprod', text: 'Jefe de producción: su indicador de producción diaria depende del cambio', answer: 'gestionar', why: 'Decide turnos y prioridades; el cambio afecta su día a día.' },
  { id: 'sindicato', text: 'Representante sindical: puede frenar cambios en puestos de trabajo', answer: 'gestionar', why: 'Poder alto y, en cuanto se toquen puestos, interés alto.' },
  { id: 'financiero', text: 'Director financiero: aprueba inversiones, poco contacto con la planta', answer: 'satisfecho', why: 'Mucho poder, interés bajo: informes breves orientados a resultados.' },
  { id: 'calidad', text: 'Gerente de calidad corporativa: audita una vez al año', answer: 'satisfecho', why: 'Puede vetar cambios de proceso, pero no le interesa el detalle.' },
  { id: 'operarios', text: 'Operarios de inyección: cambian su forma de trabajar', answer: 'informado', why: 'Interés muy alto, poder individual bajo: comunicación frecuente y participación.' },
  { id: 'mantenimiento', text: 'Técnicos de mantenimiento: harán parte de los cambios de molde', answer: 'informado', why: 'Les afecta directamente; se les informa y se les incluye en el diseño.' },
  { id: 'compras', text: 'Analista de compras: tramita algunos carritos y herramientas', answer: 'monitorear', why: 'Poco poder y poco interés en el proyecto.' },
  { id: 'cliente', text: 'Recepción de visitantes: no se ve afectada', answer: 'monitorear', why: 'Ni poder ni interés en el cambio.' },
]
const CATS = [
  { id: 'gestionar', label: 'Gestionar de cerca', hint: 'Poder alto · interés alto' },
  { id: 'satisfecho', label: 'Mantener satisfecho', hint: 'Poder alto · interés bajo' },
  { id: 'informado', label: 'Mantener informado', hint: 'Poder bajo · interés alto' },
  { id: 'monitorear', label: 'Monitorear', hint: 'Poder bajo · interés bajo' },
]

const METERS: Meter[] = [
  { id: 'apoyo', label: 'Apoyo de los operarios', start: 35, min: 0, max: 100, unit: ' %' },
  { id: 'patro', label: 'Respaldo del patrocinador', start: 60, min: 0, max: 100, unit: ' %' },
  { id: 'adopcion', label: 'Adopción del nuevo estándar', start: 0, min: 0, max: 100, unit: ' %' },
  { id: 'semanas', label: 'Semanas usadas (de 16)', start: 0, min: 0, max: 30, goodHigh: false },
]

const SCENES: DScene[] = [
  {
    id: 's1',
    title: 'Conciencia: por qué cambiar',
    speaker: 'Don Álvaro',
    role: 'operario con 22 años en inyección',
    text: '«Ingeniero, los cambios de molde siempre se han hecho así y la planta sigue funcionando. ¿Para qué cambiar ahora?»',
    options: [
      {
        text: 'Mostrarle los datos: el cliente pidió lotes más pequeños, el cambio de 95 min nos obliga a producir de más y hay 6 días de inventario que no se vende.',
        next: 's2',
        quality: 'good',
        effects: { apoyo: 10, semanas: 1 },
        feedback: 'Explicar el «por qué» con datos del negocio crea conciencia (A de ADKAR).',
      },
      {
        text: '«Es una orden de la gerencia.»',
        next: 's2',
        quality: 'bad',
        effects: { apoyo: -15 },
        feedback: 'La autoridad obtiene obediencia, no compromiso. La resistencia se esconde y reaparece después.',
      },
      {
        text: 'Prometerle que nadie perderá el empleo y seguir sin más explicación.',
        next: 's2',
        quality: 'ok',
        effects: { apoyo: 3 },
        feedback: 'Reduce el miedo, pero no explica la necesidad del cambio.',
      },
    ],
  },
  {
    id: 's2',
    title: 'Deseo: qué gana cada uno',
    speaker: 'Marcela',
    role: 'supervisora del turno B',
    text: '«Mis operarios piensan que el SMED es para que trabajen más rápido por el mismo sueldo.»',
    options: [
      {
        text: 'Hacer un taller donde ellos mismos filman un cambio y señalan lo que más les molesta (buscar herramientas, cargar pesos).',
        next: 's3',
        quality: 'good',
        effects: { apoyo: 15, semanas: 1 },
        feedback: 'Cuando la gente descubre el problema por sí misma, el deseo de cambiar es propio.',
      },
      {
        text: 'Ofrecer un bono por cada minuto reducido.',
        next: 's3',
        quality: 'ok',
        effects: { apoyo: 8, patro: -5 },
        feedback: 'Los incentivos ayudan a corto plazo, pero pueden premiar atajos inseguros.',
      },
      { text: 'Ignorar el rumor: los resultados hablarán por sí solos.', next: 's3', quality: 'bad', effects: { apoyo: -10 }, feedback: 'Un rumor sin respuesta se convierte en la versión oficial.' },
    ],
  },
  {
    id: 's3',
    title: 'El patrocinador se impacienta',
    speaker: 'Gerente de planta',
    text: '«Quiero ver el cambio en 20 minutos ya. ¿Por qué no lo imponemos en las cuatro máquinas este lunes?»',
    options: [
      {
        text: 'Proponer un piloto en la inyectora 3 durante dos semanas, con métricas visibles, y luego extender.',
        next: 's4',
        quality: 'good',
        effects: { patro: 5, semanas: 2, adopcion: 15 },
        feedback: 'Un piloto reduce el riesgo, genera evidencia y crea promotores internos.',
      },
      {
        text: 'Aceptar y lanzar en las cuatro máquinas.',
        next: 's4b',
        quality: 'bad',
        effects: { patro: 10, apoyo: -15, adopcion: 10 },
        feedback: 'Rápido en el papel, pero sin capacitación ni ajuste del estándar.',
      },
      { text: 'Pedir tres meses más para analizar.', next: 's4', quality: 'bad', effects: { patro: -20, semanas: 6 }, feedback: 'Parálisis por análisis: el patrocinador pierde confianza.' },
    ],
  },
  {
    id: 's4b',
    title: 'Lunes caótico',
    speaker: 'Jefe de producción',
    text: '«En dos máquinas el cambio tardó más que antes. Faltaban carros y nadie sabía la secuencia. Producción está furiosa.»',
    options: [
      {
        text: 'Reconocer el error, volver al método anterior en tres máquinas y convertir la inyectora 3 en piloto.',
        next: 's4',
        quality: 'good',
        effects: { apoyo: 10, patro: -5, semanas: 2 },
        feedback: 'Corregir rápido y con humildad recupera credibilidad.',
      },
      {
        text: 'Culpar a los operarios por no seguir el procedimiento.',
        next: 's4',
        quality: 'bad',
        effects: { apoyo: -20, semanas: 2 },
        feedback: 'El problema era del sistema (sin capacitación ni recursos), no de las personas.',
      },
    ],
  },
  {
    id: 's4',
    title: 'Conocimiento: aprender el nuevo método',
    speaker: 'Marcela',
    text: '«¿Cómo vamos a enseñar la nueva secuencia del cambio de molde?»',
    options: [
      {
        text: 'Hoja de trabajo estándar con fotos, hecha con los operarios del piloto, y entrenamiento TWI en el puesto.',
        next: 's5',
        quality: 'good',
        effects: { adopcion: 20, apoyo: 5, semanas: 2 },
        feedback: 'Instrucción de trabajo (TWI): mostrar, hacer y verificar en el puesto real.',
      },
      { text: 'Enviar el procedimiento por correo y pedir que lo firmen.', next: 's5', quality: 'bad', effects: { adopcion: 3 }, feedback: 'Firmar no es saber. El conocimiento requiere práctica.' },
      { text: 'Un curso de un día en el aula con teoría de SMED.', next: 's5', quality: 'ok', effects: { adopcion: 8, semanas: 1 }, feedback: 'Útil para entender, pero insuficiente para ejecutar.' },
    ],
  },
  {
    id: 's5',
    title: 'Habilidad: del saber al hacer',
    speaker: 'Don Álvaro',
    text: '«Ya entendí la secuencia, pero con el molde grande me sigo demorando 35 minutos. Me da pena con los jóvenes.»',
    options: [
      {
        text: 'Acompañarlo en los próximos cambios, practicar fuera de producción y ajustar el carro de herramientas a su altura.',
        next: 's6',
        quality: 'good',
        effects: { adopcion: 20, apoyo: 10, semanas: 1 },
        feedback: 'La habilidad se construye con práctica, acompañamiento y eliminando barreras físicas.',
      },
      {
        text: 'Asignarle solo moldes pequeños de ahora en adelante.',
        next: 's6',
        quality: 'ok',
        effects: { adopcion: 5, apoyo: -3 },
        feedback: 'Evita el problema pero lo deja sin desarrollar la habilidad.',
      },
      {
        text: 'Registrar su tiempo en el tablero para motivarlo.',
        next: 's6',
        quality: 'bad',
        effects: { apoyo: -12 },
        feedback: 'Exponer a una persona en público destruye la seguridad psicológica.',
      },
    ],
  },
  {
    id: 's6',
    title: 'El sindicato pregunta',
    speaker: 'Representante sindical',
    text: '«Nos dicen que con el SMED van a quitar un puesto de técnico de mantenimiento. ¿Es cierto?»',
    options: [
      {
        text: 'Responder con transparencia: el tiempo liberado se usará en mantenimiento preventivo, y el plan está por escrito con la gerencia.',
        next: 's7',
        quality: 'good',
        effects: { apoyo: 10, patro: 5 },
        feedback: 'Transparencia y compromisos verificables reducen la resistencia formal.',
      },
      { text: '«No puedo comentar eso.»', next: 's7', quality: 'bad', effects: { apoyo: -15, semanas: 2 }, feedback: 'El silencio confirma el temor.' },
    ],
  },
  {
    id: 's7',
    title: 'Refuerzo: que el cambio se quede',
    speaker: 'Gerente de planta',
    text: '«Ya bajamos a 18 minutos en tres máquinas. ¿Qué hacemos para que no se pierda?»',
    options: [
      {
        text: 'Reconocer públicamente al equipo, incluir el tiempo de cambio en la reunión diaria y auditar el estándar cada semana durante tres meses.',
        next: null,
        quality: 'good',
        effects: { adopcion: 25, apoyo: 10, patro: 10, semanas: 1 },
        feedback: 'Reconocimiento, indicadores visibles y auditoría escalonada: refuerzo (R de ADKAR).',
      },
      {
        text: 'Cerrar el proyecto y pasar al siguiente.',
        next: null,
        quality: 'bad',
        effects: { adopcion: -15, patro: 5 },
        feedback: 'Sin refuerzo, la mayoría de los cambios vuelve al estado anterior en meses.',
      },
      {
        text: 'Pedir a calidad que lo incluya en la próxima auditoría anual.',
        next: null,
        quality: 'ok',
        effects: { adopcion: 5 },
        feedback: 'Ayuda, pero un año es demasiado tiempo sin seguimiento.',
      },
    ],
  },
]

export default function GestionCambio() {
  const [tab, setTab] = useState<'mapa' | 'roles' | 'adkar'>('mapa')
  const [mapScore, setMapScore] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState<number | null>(null)
  const [roleScore, setRoleScore] = useState<number | null>(null)
  const d = useDialogue(SCENES, METERS, 's1')
  const { submit } = useScore()

  const r = d.result
  const roleNow = Math.max(0, Math.min(100, (r.meters.apoyo * 0.35 + r.meters.adopcion * 0.35 + r.meters.patro * 0.2) * 1.2 + Math.max(0, 16 - r.meters.semanas) * 0.6))
  const parts = [mapScore, roleScore, quizScore]
  const total = (mapScore ?? 0) * 0.25 + (roleScore ?? 0) * 0.5 + (quizScore ?? 0) * 0.25
  const report = (m: number | null, ro: number | null, q: number | null) => {
    const t = (m ?? 0) * 0.25 + (ro ?? 0) * 0.5 + (q ?? 0) * 0.25
    submit(t)
  }

  return (
    <>
      <Theory>
        <h4>El lado humano de la mejora</h4>
        <p>La mayoría de los proyectos Lean Six Sigma que fracasan no lo hacen por la técnica sino por la gente. La aceptación importa tanto como la calidad de la solución.</p>
        <Formula>Efectividad = Calidad de la solución × Aceptación</Formula>
        <h4>ADKAR (Prosci)</h4>
        <ul>
          <li>
            <strong>Awareness</strong> (conciencia): entender por qué es necesario el cambio.
          </li>
          <li>
            <strong>Desire</strong> (deseo): querer participar.
          </li>
          <li>
            <strong>Knowledge</strong> (conocimiento): saber cómo cambiar.
          </li>
          <li>
            <strong>Ability</strong> (habilidad): poder hacerlo en la práctica.
          </li>
          <li>
            <strong>Reinforcement</strong> (refuerzo): sostener el cambio.
          </li>
        </ul>
        <p>El primer eslabón que falla es el punto de barrera: no sirve capacitar (K) a quien todavía no quiere (D).</p>
        <h4>Mapa de interesados</h4>
        <p>Se clasifica a cada actor por su poder sobre el proyecto y su interés en él. La estrategia de comunicación cambia en cada cuadrante.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'mapa', label: `1. Mapa de interesados${mapScore !== null ? ' ✓' : ''}` },
          { id: 'roles', label: `2. Implementar el cambio${roleScore !== null ? ' ✓' : ''}` },
          { id: 'adkar', label: `3. Diagnóstico ADKAR${quizScore !== null ? ' ✓' : ''}` },
        ]}
      />
      {tab === 'mapa' && (
        <Panel title="Ubica a cada interesado del proyecto SMED en la matriz poder/interés">
          <SortingBoard
            items={STAKE}
            categories={CATS}
            columns={4}
            onScore={(s) => {
              setMapScore(s)
              report(s, roleScore, quizScore)
            }}
          />
        </Panel>
      )}
      {tab === 'roles' && (
        <>
          <Feedback tone="info">
            Implementas el nuevo estándar de cambio de molde (SMED) en el área de inyección. Tienes 16 semanas. Cada decisión mueve el apoyo de los operarios, el respaldo del patrocinador y la
            adopción real del estándar.
          </Feedback>
          <div className="mt">
            {!d.finished ? (
              <DialogueView
                d={d}
                meters={METERS}
                finishLabel="Ver resultado"
                onFinish={() => {
                  setRoleScore(roleNow)
                  report(mapScore, roleNow, quizScore)
                }}
              />
            ) : (
              <div className="stack">
                <ScoreCard
                  score={roleScore ?? roleNow}
                  detail={`${r.goodCount} de ${r.total} decisiones óptimas · apoyo ${Math.round(r.meters.apoyo)} % · adopción ${Math.round(r.meters.adopcion)} % · ${Math.round(r.meters.semanas)} semanas`}
                  onRetry={d.reset}
                />
                <table className="table">
                  <thead>
                    <tr>
                      <th>Situación</th>
                      <th>Tu decisión</th>
                      <th>Calidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.path.map((p, i) => (
                      <tr key={i}>
                        <td>{SCENES.find((s) => s.id === p.scene)?.title}</td>
                        <td className="small">{p.option.text}</td>
                        <td>{p.option.quality === 'good' ? 'Óptima' : p.option.quality === 'ok' ? 'Aceptable' : 'Contraproducente'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
      {tab === 'adkar' && (
        <Panel title="¿Dónde está el punto de barrera?">
          <Quiz
            questions={[
              {
                q: 'Los operarios saben la nueva secuencia y la ejecutan bien en el entrenamiento, pero en el turno de noche vuelven al método viejo porque «nadie revisa».',
                options: ['Conciencia', 'Deseo', 'Conocimiento', 'Habilidad', 'Refuerzo'],
                answer: 4,
                why: 'Saben y pueden: falta el refuerzo (seguimiento, auditoría, reconocimiento).',
              },
              {
                q: 'Una técnica pregunta en la reunión: «¿Y por qué tenemos que bajar el tiempo de cambio si el cliente no se ha quejado?»',
                options: ['Conciencia', 'Deseo', 'Conocimiento', 'Habilidad', 'Refuerzo'],
                answer: 0,
                why: 'No entiende la necesidad del cambio: barrera de conciencia.',
              },
              {
                q: 'Un operario entiende la razón y quiere participar, pero nunca ha usado las abrazaderas rápidas y no sabe en qué orden soltarlas.',
                options: ['Conciencia', 'Deseo', 'Conocimiento', 'Habilidad', 'Refuerzo'],
                answer: 2,
                why: 'Quiere pero no sabe cómo: falta conocimiento.',
              },
              {
                q: 'Entiende el porqué, sabe el método, pero dice: «Eso es para los jóvenes, a mí me faltan dos años para pensionarme; no me interesa.»',
                options: ['Conciencia', 'Deseo', 'Conocimiento', 'Habilidad', 'Refuerzo'],
                answer: 1,
                why: 'Entiende pero no quiere: barrera de deseo. Hay que trabajar el «qué gano yo».',
              },
              {
                q: 'Una operaria conoce la secuencia, quiere hacerlo, pero el carro de herramientas es demasiado alto y no alcanza el molde superior sin ayuda.',
                options: ['Conciencia', 'Deseo', 'Conocimiento', 'Habilidad', 'Refuerzo'],
                answer: 3,
                why: 'Sabe y quiere, pero una barrera física le impide ejecutar: habilidad.',
              },
            ]}
            onDone={(s) => {
              setQuizScore(s)
              report(mapScore, roleScore, s)
            }}
          />
        </Panel>
      )}
      {parts.every((p) => p !== null) && (
        <div className="mt">
          <ScoreCard score={total} detail={`Mapa ${Math.round(mapScore!)} · implementación ${Math.round(roleScore!)} · ADKAR ${Math.round(quizScore!)} (pesos 25/50/25)`} />
        </div>
      )}
    </>
  )
}
