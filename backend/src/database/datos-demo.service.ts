import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Like, Not } from 'typeorm';
import { UsuarioActual } from '../common/decorators';
import { RolCodigo, TipoCatalogo, TipoRespuesta } from '../common/enums';
import { CatalogoItem } from '../modules/catalogos/catalogo-item.entity';
import { Especie } from '../modules/catalogos/especie.entity';
import { ChecklistsService } from '../modules/checklists/checklists.service';
import { Pregunta } from '../modules/checklists/pregunta.entity';
import { Evaluacion } from '../modules/evaluaciones/evaluacion.entity';
import { EvaluacionesService } from '../modules/evaluaciones/evaluaciones.service';
import { Finca } from '../modules/fincas/finca.entity';
import { InventarioAnimal } from '../modules/fincas/inventario-animal.entity';
import { Usuario } from '../modules/usuarios/usuario.entity';
import { SeedService } from './seed.service';

/** Prefijo del registro ICA de las fincas de demostración (permite identificarlas y no duplicarlas). */
export const PREFIJO_DEMO = 'DEMO-';

/** Generador pseudoaleatorio determinista (mulberry32): mismos datos en cada instalación. */
export function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Genera una respuesta para una pregunta según la "calidad" de la finca (0 = muy mala, 1 = excelente).
 * Con probabilidad `calidad` se elige la respuesta que cumple; si no, una que incumple.
 */
export function respuestaSimulada(p: Pregunta, calidad: number, rnd: () => number): unknown {
  // Las granjas priorizan los indicadores críticos: su probabilidad de cumplir es mayor.
  const probabilidad = p.critica ? calidad + (1 - calidad) * 0.75 : calidad;
  const cumple = rnd() < probabilidad;
  const cfg = p.config ?? {};
  switch (p.tipo) {
    case TipoRespuesta.SI_NO:
      return cumple ? 'SI' : 'NO';
    case TipoRespuesta.UNICA: {
      const opciones = (p.opciones ?? []).filter((o) => o.valor !== 'NA').sort((a, b) => b.puntaje - a.puntaje);
      if (!opciones.length) return null;
      if (cumple) return opciones[0].valor;
      const resto = opciones.slice(1);
      return resto[Math.floor(rnd() * resto.length)]?.valor ?? opciones[0].valor;
    }
    case TipoRespuesta.MULTIPLE: {
      const opciones = p.opciones ?? [];
      const ideal = opciones.find((o) => o.puntaje === 1);
      if (ideal) {
        // Pregunta tipo "signos clínicos": la opción ideal excluye a las demás.
        const malas = opciones.filter((o) => o.puntaje === 0);
        return cumple || !malas.length ? [ideal.valor] : [malas[Math.floor(rnd() * malas.length)].valor];
      }
      const elegidas = opciones.filter(() => rnd() < calidad).map((o) => o.valor);
      return elegidas.length ? elegidas : [opciones[0]?.valor].filter(Boolean);
    }
    case TipoRespuesta.ESCALA: {
      const min = cfg.min ?? 1;
      const max = cfg.max ?? 5;
      const base = min + calidad * (max - min) + (rnd() - 0.5) * 2;
      return Math.max(min, Math.min(max, Math.round(base)));
    }
    case TipoRespuesta.NUMERICA: {
      const lo = cfg.optimoMin ?? 0;
      const hi = cfg.optimoMax;
      if (cumple) {
        const valor = hi === undefined ? lo * (1.05 + rnd() * 0.4) : lo + (hi - lo) * (0.2 + rnd() * 0.6);
        return Math.round(valor);
      }
      // Fuera de rango: por debajo del mínimo si existe, o por encima del máximo.
      if (hi === undefined || (lo > 0 && rnd() < 0.5)) return Math.round(lo * (0.6 + rnd() * 0.3));
      return Math.round(hi * (1.15 + rnd() * 0.6));
    }
    default:
      return null; // TEXTO y EVIDENCIA no son obligatorias en el checklist de conejos.
  }
}

interface FincaDemo {
  nombre: string;
  propietario: string;
  municipio: string;
  vereda: string;
  lat: number;
  lon: number;
  sistema: string;
  tipo: string;
  inventario: number[];
}

const FINCAS_DEMO: FincaDemo[] = [
  { nombre: 'Cunícola San Isidro', propietario: 'Ana Lucía Restrepo', municipio: 'Rionegro', vereda: 'Vereda Abreo', lat: 6.155, lon: -75.374, sistema: 'Carne', tipo: 'Mediano productor', inventario: [45, 6, 150, 120, 260, 12] },
  { nombre: 'Granja Los Alpes', propietario: 'Carlos Andrés Mejía', municipio: 'Zipaquirá', vereda: 'Vereda San Jorge', lat: 5.022, lon: -74.005, sistema: 'Ciclo completo', tipo: 'Gran productor', inventario: [90, 10, 300, 240, 520, 20] },
  { nombre: 'Conejera El Paraíso', propietario: 'Luz Marina Ortiz', municipio: 'Pasto', vereda: 'Vereda Cabrera', lat: 1.214, lon: -77.281, sistema: 'Carne', tipo: 'Pequeño productor', inventario: [8, 1, 25, 18, 30, 2] },
  { nombre: 'Granja Universitaria La Cooperativa', propietario: 'Universidad Cooperativa de Colombia', municipio: 'Medellín', vereda: 'Corregimiento Santa Elena', lat: 6.21, lon: -75.5, sistema: 'Investigación', tipo: 'Granja académica', inventario: [20, 3, 60, 45, 80, 6] },
  { nombre: 'Conejos de la Montaña', propietario: 'Pedro Pablo Rincón', municipio: 'Duitama', vereda: 'Vereda Higueras', lat: 5.826, lon: -73.034, sistema: 'Pie de cría', tipo: 'Pequeño productor', inventario: [15, 3, 40, 30, 20, 8] },
  { nombre: 'Cunicultura Villa María', propietario: 'Sandra Patricia Giraldo', municipio: 'Villamaría', vereda: 'Vereda Llanitos', lat: 5.045, lon: -75.515, sistema: 'Mascotas', tipo: 'Pequeño productor', inventario: [10, 2, 30, 20, 0, 4] },
];

/** Plan de visitas: finca (índice en la lista completa), calidad, fecha y estado final. */
const VISITAS: { finca: number; calidad: number; fecha: string; estado: 'FINALIZADA' | 'VALIDADA' | 'CERRADA' }[] = [
  { finca: 0, calidad: 0.62, fecha: '2026-08-12', estado: 'CERRADA' },
  { finca: 0, calidad: 0.82, fecha: '2026-10-21', estado: 'VALIDADA' },
  { finca: 1, calidad: 0.45, fecha: '2026-08-20', estado: 'CERRADA' },
  { finca: 1, calidad: 0.6, fecha: '2026-10-28', estado: 'FINALIZADA' },
  { finca: 2, calidad: 0.88, fecha: '2026-09-02', estado: 'VALIDADA' },
  { finca: 3, calidad: 0.72, fecha: '2026-09-09', estado: 'VALIDADA' },
  { finca: 4, calidad: 0.4, fecha: '2026-09-16', estado: 'VALIDADA' },
  { finca: 4, calidad: 0.58, fecha: '2026-10-27', estado: 'FINALIZADA' },
  { finca: 5, calidad: 0.94, fecha: '2026-09-23', estado: 'VALIDADA' },
  { finca: 6, calidad: 0.3, fecha: '2026-09-30', estado: 'VALIDADA' },
  { finca: 7, calidad: 0.78, fecha: '2026-10-07', estado: 'VALIDADA' },
  { finca: 7, calidad: 0.86, fecha: '2026-10-30', estado: 'FINALIZADA' },
];

/**
 * HU-27 - Datos de prueba para la demostración y los resultados estadísticos.
 * Crea 6 fincas adicionales y 12 evaluaciones diligenciadas con el checklist vigente (v2),
 * usando los mismos servicios de la aplicación (cálculo, diagnóstico, recomendaciones y estados).
 * Se ejecuta una sola vez (las fincas se marcan con registro ICA "DEMO-") y se desactiva con SEED_DEMO=false.
 */
@Injectable()
export class DatosDemoService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatosDemoService.name);

  constructor(
    private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly seed: SeedService,
    private readonly checklists: ChecklistsService,
    private readonly evaluaciones: EvaluacionesService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('SEED_DEMO') === 'false' || this.config.get('NODE_ENV') === 'production') return;
    // No bloquea el arranque de la API: se ejecuta en segundo plano.
    void this.seed.listo.then(() => this.cargar()).catch((e) => this.logger.warn(`Datos de demostración: ${e.message}`));
  }

  async cargar() {
    const fincasRepo = this.ds.getRepository(Finca);
    if (await fincasRepo.count({ where: { registroIca: Like(`${PREFIJO_DEMO}%`) } })) return;
    const conejo = await this.ds.getRepository(Especie).findOneBy({ codigo: 'CONEJO' });
    const evaluadorU = await this.ds.getRepository(Usuario).findOne({ where: { email: 'evaluador@ica.test' }, relations: { rol: true } });
    const adminU = await this.ds.getRepository(Usuario).findOne({ where: { email: 'admin@ica.test' }, relations: { rol: true } });
    if (!conejo || !evaluadorU || !adminU) return;
    this.logger.log('Cargando datos de demostración (6 fincas y 12 evaluaciones)...');

    const catalogos = this.ds.getRepository(CatalogoItem);
    const buscar = (tipo: TipoCatalogo, nombre: string) => catalogos.findOne({ where: { tipo, nombre }, relations: { padre: true } });
    const categorias = ['Reproductoras', 'Reproductores', 'Gazapos lactantes', 'Gazapos destetos', 'Engorde', 'Reemplazos'];

    const nuevas: Finca[] = [];
    for (const [i, f] of FINCAS_DEMO.entries()) {
      const municipio = await buscar(TipoCatalogo.MUNICIPIO, f.municipio);
      nuevas.push(
        await fincasRepo.save(
          fincasRepo.create({
            nombre: f.nombre,
            registroIca: `${PREFIJO_DEMO}${String(i + 1).padStart(3, '0')}`,
            propietario: f.propietario,
            email: 'propietario@finca.test',
            telefono: '3000000000',
            departamento: municipio?.padre ?? null,
            municipio,
            vereda: f.vereda,
            direccion: 'Finca de demostración',
            latitud: f.lat,
            longitud: f.lon,
            areaHectareas: 1 + (i % 4),
            sistemaProductivo: await buscar(TipoCatalogo.SISTEMA_PRODUCTIVO, f.sistema),
            tipoProductor: await buscar(TipoCatalogo.TIPO_PRODUCTOR, f.tipo),
            especies: [conejo],
            creadoPor: { id: evaluadorU.id } as Usuario,
            inventario: f.inventario.map((cantidad, k) =>
              this.ds.getRepository(InventarioAnimal).create({ especie: conejo, categoria: categorias[k], cantidad }),
            ),
          }),
        ),
      );
    }
    // Las dos fincas de ejemplo del seed base y las seis nuevas.
    const base = await fincasRepo.find({ where: { registroIca: Not(Like(`${PREFIJO_DEMO}%`)) }, order: { id: 'ASC' }, take: 2 });
    const fincas = [...base, ...nuevas];

    const evaluador: UsuarioActual = { id: evaluadorU.id, email: evaluadorU.email, nombre: evaluadorU.nombre, rol: RolCodigo.EVALUADOR };
    const admin: UsuarioActual = { id: adminU.id, email: adminU.email, nombre: adminU.nombre, rol: RolCodigo.ADMIN };
    const checklist = await this.checklists.vigente(conejo.id);
    const preguntas = checklist.dimensiones.flatMap((d) => d.criterios.flatMap((c) => c.preguntas));

    let creadas = 0;
    for (const [n, v] of VISITAS.entries()) {
      const finca = fincas[v.finca];
      if (!finca) continue;
      const rnd = aleatorio(1000 + n * 37);
      const ev = await this.evaluaciones.crear({ fincaId: finca.id, especieId: conejo.id, fechaVisita: `${v.fecha}T12:00:00` }, evaluador);
      const respuestas = preguntas
        .map((p) => ({ preguntaId: p.id, valor: respuestaSimulada(p, v.calidad, rnd) }))
        .filter((r) => r.valor !== null);
      await this.evaluaciones.guardarRespuestas(
        ev.id,
        { respuestas, seccionActual: checklist.dimensiones.length - 1, observacionGeneral: 'Evaluación de demostración generada automáticamente.' },
        evaluador,
      );
      await this.evaluaciones.finalizar(ev.id, evaluador);
      if (v.estado !== 'FINALIZADA') await this.evaluaciones.cambiarEstado(ev.id, { accion: 'validar' }, admin);
      if (v.estado === 'CERRADA') await this.evaluaciones.cambiarEstado(ev.id, { accion: 'cerrar' }, admin);
      // La fecha de finalización coincide con la visita para que el historial sea coherente.
      await this.ds.getRepository(Evaluacion).update(ev.id, { fechaFinalizacion: new Date(`${v.fecha}T16:00:00`) });
      creadas++;
    }
    this.logger.log(`Datos de demostración cargados: ${nuevas.length} fincas y ${creadas} evaluaciones.`);
  }
}
