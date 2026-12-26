import { Feedback, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { DialogueView } from '../../engines/roleplay/Dialogue'
import { useDialogue, type DScene, type Meter } from '../../engines/roleplay/useDialogue'

const METERS: Meter[] = [
  { id: 'ahorro', label: 'Ahorro anual proyectado', start: 0, min: 0, max: 300, unit: ' M$' },
  { id: 'sponsor', label: 'Confianza del patrocinador', start: 60, min: 0, max: 100 },
  { id: 'semanas', label: 'Semanas consumidas', start: 0, min: 0, max: 30, goodHigh: false },
  { id: 'datos', label: 'Solidez de los datos', start: 40, min: 0, max: 100 },
]

const T = ({ rows }: { rows: (string | number)[][] }) => (
  <table className="table">
    <tbody>
      {rows.map((r, i) => (
        <tr key={i}>{r.map((c, j) => (i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>
      ))}
    </tbody>
  </table>
)

const SCENES: DScene[] = [
  {
    id: 'd1',
    title: 'Definir · El problema',
    speaker: 'Gerente de planta',
    role: 'patrocinador',
    text: 'Los rechazos de carcasas nos están matando. El cliente principal devolvió dos lotes este trimestre. Necesito que lideres un proyecto. ¿Cómo planteas el problema?',
    evidence: (
      <T
        rows={[
          ['Indicador', 'Valor'],
          ['Rechazo interno (últimos 6 meses)', '6,8 %'],
          ['Meta corporativa', '2,0 %'],
          ['Costo de no calidad', '410 M$/año'],
        ]}
      />
    ),
    options: [
      {
        text: '“El rechazo interno de carcasas de la línea 2 es 6,8 % (ene–jun), frente a una meta de 2 %, con un costo de 410 M$/año.”',
        next: 'd2',
        quality: 'good',
        effects: { sponsor: 10, datos: 10, semanas: 1 },
        feedback: 'Bien: el enunciado describe qué, dónde, cuándo, cuánto y su impacto, sin culpables ni soluciones.',
      },
      {
        text: '“Los operarios del turno noche no tienen cuidado y hay que capacitarlos.”',
        next: 'd2',
        quality: 'bad',
        effects: { sponsor: -10, semanas: 1 },
        feedback: 'Supone una causa y una solución antes de medir. Un enunciado de problema no culpa ni propone soluciones.',
      },
      {
        text: '“Hay que comprar una inyectora nueva para bajar los rechazos.”',
        next: 'd2',
        quality: 'bad',
        effects: { sponsor: -5, semanas: 1 },
        feedback: 'Saltar a la solución sin datos es el error más común. DMAIC existe para evitarlo.',
      },
    ],
  },
  {
    id: 'd2',
    title: 'Definir · Alcance y meta',
    speaker: 'Gerente de planta',
    text: 'Bien. ¿Qué alcance y meta propones para el charter?',
    options: [
      {
        text: 'Línea 2, carcasa modelo CX-200; reducir rechazo de 6,8 % a 3,0 % en 16 semanas.',
        next: 'm1',
        quality: 'good',
        effects: { sponsor: 10, ahorro: 0, semanas: 1 },
        feedback: 'Alcance acotado y meta SMART: medible, alcanzable y con plazo.',
      },
      {
        text: 'Todas las líneas y todos los productos; llegar a cero defectos.',
        next: 'm1',
        quality: 'bad',
        effects: { sponsor: -10, semanas: 3 },
        feedback: 'Un alcance de “todo” hace el proyecto inmanejable y una meta de cero no es realista para 16 semanas.',
      },
      {
        text: 'Línea 2; “mejorar la calidad lo máximo posible”.',
        next: 'm1',
        quality: 'ok',
        effects: { sponsor: -3, semanas: 1 },
        feedback: 'El alcance es razonable pero la meta no es medible: ¿cómo sabrás que terminaste?',
      },
    ],
  },
  {
    id: 'm1',
    title: 'Medir · El sistema de medición',
    speaker: 'Supervisora de calidad',
    text: 'Para medir el espesor de pared usamos calibradores en cada turno. ¿Qué haces antes de recolectar datos?',
    options: [
      {
        text: 'Un estudio Gage R&R con 10 piezas, 3 inspectores y 3 repeticiones.',
        next: 'm2',
        quality: 'good',
        effects: { datos: 25, semanas: 2 },
        feedback: 'Validar el sistema de medición evita tomar decisiones con datos que son ruido. Resultado: %GRR = 18 %, se ajusta el método y baja a 8 %.',
      },
      {
        text: 'Recolectar datos de inmediato: los calibradores son nuevos.',
        next: 'm2',
        quality: 'bad',
        effects: { datos: -20, semanas: 0 },
        feedback: 'Un instrumento nuevo puede estar bien; el sistema (método, operario, pieza) no necesariamente. Sin MSA los datos pueden engañar.',
      },
      {
        text: 'Cambiar todos los calibradores por un equipo láser.',
        next: 'm2',
        quality: 'ok',
        effects: { datos: 5, semanas: 4, sponsor: -5 },
        feedback: 'Puede funcionar, pero es una inversión sin evidencia. Primero evalúa el sistema actual.',
      },
    ],
  },
  {
    id: 'm2',
    title: 'Medir · Línea base',
    speaker: 'Analista de datos',
    text: 'Con los datos de 4 semanas, ¿cómo estableces la línea base?',
    evidence: (
      <T
        rows={[
          ['Defecto', 'Piezas', '%'],
          ['Rebaba', 412, '48 %'],
          ['Espesor fuera de espec.', 231, '27 %'],
          ['Rechupe', 118, '14 %'],
          ['Raya', 64, '7 %'],
          ['Otros', 35, '4 %'],
        ]}
      />
    ),
    options: [
      {
        text: 'Pareto de defectos + capacidad del espesor (Cpk) + gráfico de control del % rechazo.',
        next: 'a1',
        quality: 'good',
        effects: { datos: 20, semanas: 2, sponsor: 5 },
        feedback: 'Rebaba y espesor suman 75 %: ahí está el foco. Cpk de espesor = 0,71, el proceso no es capaz.',
      },
      {
        text: 'Promediar el rechazo semanal y reportarlo.',
        next: 'a1',
        quality: 'ok',
        effects: { datos: 0, semanas: 1 },
        feedback: 'Un promedio no dice dónde está el problema ni si el proceso es estable.',
      },
    ],
  },
  {
    id: 'a1',
    title: 'Analizar · Causas potenciales',
    speaker: 'Equipo del proyecto',
    text: 'En la lluvia de ideas salieron 23 causas posibles de la rebaba. ¿Cómo avanzas?',
    options: [
      {
        text: 'Ishikawa por 6M, priorizar con matriz causa-efecto y verificar las 4 principales con datos.',
        next: 'a2',
        quality: 'good',
        effects: { datos: 15, semanas: 2 },
        feedback: 'Se priorizan: presión de sostenimiento, temperatura del molde, desgaste de la línea de partición y humedad del material.',
      },
      {
        text: 'Atacar las 23 causas al mismo tiempo.',
        next: 'a2',
        quality: 'bad',
        effects: { semanas: 6, sponsor: -15 },
        feedback: 'Sin priorizar se dispersan recursos y no sabrás qué cambio funcionó.',
      },
      {
        text: 'Votar y quedarse con la causa más popular.',
        next: 'a2',
        quality: 'ok',
        effects: { datos: -5, semanas: 1 },
        feedback: 'La votación sirve para priorizar, pero la causa debe verificarse con datos.',
      },
    ],
  },
  {
    id: 'a2',
    title: 'Analizar · Verificar la causa',
    speaker: 'Analista de datos',
    text: 'Comparaste el % de rebaba con presión de sostenimiento alta y baja. ¿Qué prueba usas?',
    evidence: (
      <T
        rows={[
          ['Presión', 'n lotes', '% rebaba medio', 'Desv.'],
          ['Baja (60 bar)', 18, '2,1 %', '0,6'],
          ['Alta (80 bar)', 18, '4,7 %', '0,9'],
        ]}
      />
    ),
    options: [
      {
        text: 'Prueba t de dos muestras: p < 0,001, la presión alta aumenta significativamente la rebaba.',
        next: 'i1',
        quality: 'good',
        effects: { datos: 15, ahorro: 40 },
        feedback: 'Correcto: dos grupos, variable continua → t de dos muestras. La causa queda verificada.',
      },
      { text: 'Chi-cuadrado sobre los promedios.', next: 'i1', quality: 'bad', effects: { datos: -10 }, feedback: 'Chi-cuadrado compara conteos en categorías, no promedios de variables continuas.' },
      {
        text: 'Se nota a simple vista, no hace falta prueba.',
        next: 'i1',
        quality: 'ok',
        effects: { datos: -5 },
        feedback: 'Aquí la diferencia es grande, pero sin prueba no cuantificas el riesgo de equivocarte.',
      },
    ],
  },
  {
    id: 'i1',
    title: 'Mejorar · Encontrar la configuración',
    speaker: 'Ingeniero de procesos',
    text: 'Hay tres factores de máquina que podrían interactuar: presión, temperatura del molde y tiempo de enfriamiento. ¿Cómo encuentras la mejor combinación?',
    options: [
      {
        text: 'DOE factorial 2³ con 2 réplicas (16 corridas).',
        next: 'i2',
        quality: 'good',
        effects: { ahorro: 120, semanas: 3, datos: 10 },
        feedback: 'El DOE revela una interacción presión × temperatura. Configuración óptima: 62 bar, 55 °C, 18 s → rebaba 0,9 %.',
      },
      {
        text: 'Cambiar un factor a la vez hasta que mejore.',
        next: 'i2',
        quality: 'ok',
        effects: { ahorro: 50, semanas: 6 },
        feedback: 'Un factor a la vez es lento y no detecta interacciones; encontraste una mejora parcial.',
      },
      {
        text: 'Dejar la configuración que dijo el proveedor del molde.',
        next: 'i2',
        quality: 'bad',
        effects: { ahorro: 10, sponsor: -5 },
        feedback: 'Sin experimentar en tus condiciones reales no hay evidencia de mejora.',
      },
    ],
  },
  {
    id: 'i2',
    title: 'Mejorar · Implementar',
    speaker: 'Gerente de planta',
    text: 'Los resultados del DOE se ven bien. ¿Cómo implementas?',
    options: [
      {
        text: 'Piloto de 2 semanas en un turno, con FMEA de la solución y comparación antes/después.',
        next: 'c1',
        quality: 'good',
        effects: { ahorro: 60, sponsor: 10, semanas: 2 },
        feedback: 'El piloto confirma: rechazo baja a 2,6 %. Se anticipan riesgos con el FMEA.',
      },
      {
        text: 'Cambiar los parámetros en todas las máquinas mañana.',
        next: 'c1',
        quality: 'ok',
        effects: { ahorro: 40, sponsor: -5 },
        feedback: 'Funcionó en la línea 2, pero una máquina con otro molde se descontroló. El piloto reduce ese riesgo.',
      },
    ],
  },
  {
    id: 'c1',
    title: 'Controlar · Sostener',
    speaker: 'Supervisora de calidad',
    text: '¿Cómo te aseguras de que la mejora se mantenga cuando el equipo del proyecto se disuelva?',
    options: [
      {
        text: 'Plan de control: gráfico X̄-R del espesor, parámetros bloqueados en la máquina (poka-yoke), plan de reacción y entrenamiento.',
        next: 'c2',
        quality: 'good',
        effects: { ahorro: 40, sponsor: 10, datos: 10, semanas: 2 },
        feedback: 'Los controles quedan en el proceso, no en la memoria de las personas.',
      },
      {
        text: 'Enviar un correo a los supervisores con los nuevos parámetros.',
        next: 'c2',
        quality: 'bad',
        effects: { ahorro: -40, sponsor: -10 },
        feedback: 'Seis meses después los parámetros volvieron a los antiguos y el rechazo subió a 5 %.',
      },
    ],
  },
  {
    id: 'c2',
    title: 'Controlar · Cierre',
    speaker: 'Gerente de planta',
    text: 'Último paso: ¿qué incluye el cierre del proyecto?',
    options: [
      {
        text: 'Validación financiera de ahorros, entrega formal al dueño del proceso, lecciones aprendidas y replicar en otras líneas.',
        next: null,
        quality: 'good',
        effects: { sponsor: 15, ahorro: 20, semanas: 1 },
        feedback: 'Un cierre formal transfiere la responsabilidad y multiplica el beneficio.',
      },
      {
        text: 'Celebrar y pasar al siguiente proyecto.',
        next: null,
        quality: 'ok',
        effects: { sponsor: 0 },
        feedback: 'Celebrar está bien, pero sin entrega formal ni validación financiera el resultado es frágil.',
      },
    ],
  },
]

const PHASES = [
  { id: 'D', name: 'Definir', q: '¿Cuál es el problema y qué importa al cliente?', tools: 'Charter, SIPOC, VOC/CTQ' },
  { id: 'M', name: 'Medir', q: '¿Cómo se desempeña hoy el proceso?', tools: 'MSA, capacidad, Pareto, VSM' },
  { id: 'A', name: 'Analizar', q: '¿Cuáles son las causas raíz verificadas?', tools: 'Ishikawa, 5 porqués, pruebas, regresión' },
  { id: 'I', name: 'Mejorar', q: '¿Qué solución elimina la causa?', tools: 'DOE, Kaizen, poka-yoke, piloto' },
  { id: 'C', name: 'Controlar', q: '¿Cómo se sostiene la ganancia?', tools: 'SPC, plan de control, estándares' },
]

export default function Dmaic() {
  const d = useDialogue(SCENES, METERS, 'd1')
  const { submit } = useScore()
  const phaseIdx = d.scene ? PHASES.findIndex((p) => p.id === (d.scene!.id[0].toUpperCase() === 'I' ? 'I' : d.scene!.id[0].toUpperCase())) : 5
  const r = d.result
  const score = Math.max(0, Math.min(100, (r.goodCount / SCENES.length) * 60 + (r.meters.ahorro / 300) * 20 + (r.meters.sponsor / 100) * 10 + Math.max(0, (30 - r.meters.semanas) / 30) * 10))

  return (
    <>
      <Theory>
        <h4>DMAIC</h4>
        <p>Método de cinco fases para mejorar un proceso existente. Cada fase termina con una revisión (tollgate) donde el patrocinador decide si se avanza.</p>
        <ul>
          {PHASES.map((p) => (
            <li key={p.id}>
              <strong>{p.name}:</strong> {p.q} <em>({p.tools})</em>
            </li>
          ))}
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>
          Lideras un proyecto real de reducción de rechazos. En cada escena eliges una acción; cada decisión mueve los indicadores de ahorro, confianza del patrocinador, tiempo y solidez de los datos.
        </p>
      </Theory>

      <div className="row mb" style={{ gap: 0 }}>
        {PHASES.map((p, i) => (
          <div
            key={p.id}
            style={{
              flex: 1,
              padding: '8px 10px',
              background: i === phaseIdx ? 'var(--ink)' : i < phaseIdx ? 'var(--paper-2)' : 'var(--sheet)',
              color: i === phaseIdx ? '#fff' : 'var(--ink)',
              border: '1px solid var(--rule)',
              borderRight: i < 4 ? 0 : undefined,
            }}
          >
            <div style={{ fontWeight: 750 }}>
              {p.id} · {p.name}
            </div>
            <div className="small" style={{ opacity: 0.8 }}>
              {p.tools}
            </div>
          </div>
        ))}
      </div>

      {!d.finished && <DialogueView d={d} meters={METERS} onFinish={() => submit(score)} finishLabel="Cerrar el proyecto" />}
      {d.finished && (
        <div className="stack">
          <ScoreCard
            score={score}
            detail={`${r.goodCount} de ${SCENES.length} decisiones óptimas · ahorro ${Math.round(r.meters.ahorro)} M$/año · ${Math.round(r.meters.semanas)} semanas`}
            onRetry={d.reset}
          />
          <Feedback tone="info">
            Repasa las decisiones: cada fase de DMAIC responde una pregunta distinta, y saltarse una (por ejemplo, ir directo a soluciones) suele costar tiempo y credibilidad.
          </Feedback>
          <table className="table">
            <thead>
              <tr>
                <th>Escena</th>
                <th>Tu decisión</th>
                <th>Calidad</th>
              </tr>
            </thead>
            <tbody>
              {r.path.map((p, i) => (
                <tr key={i} className={p.option.quality === 'good' ? 'ok' : p.option.quality === 'bad' ? 'crit' : 'hl'}>
                  <td>{SCENES.find((s) => s.id === p.scene)?.title}</td>
                  <td>{p.option.text}</td>
                  <td>{p.option.quality === 'good' ? 'Óptima' : p.option.quality === 'bad' ? 'Deficiente' : 'Aceptable'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
