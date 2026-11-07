import { TipoRespuesta } from '../../common/enums';
import { ConfigRespuesta, OpcionRespuesta } from '../../modules/checklists/pregunta.entity';

export interface PreguntaSeed {
  codigo: string;
  enunciado: string;
  tipo: TipoRespuesta;
  ayuda?: string;
  opciones?: OpcionRespuesta[];
  config?: ConfigRespuesta;
  peso?: number;
  critica?: boolean;
  obligatoria?: boolean;
  recomendacion?: string;
  /** Numeral de la Res. 205 de 2022 / Manual MN-IDP-05 (versión 2). */
  numeralNorma?: string | null;
  /** HU-03 - Valor sin respaldo normativo: se muestra pero no afecta el puntaje. */
  referenciaTecnica?: boolean;
}

export interface DimensionSeed {
  nombre: string;
  descripcion: string;
  peso: number;
  criterios: { nombre: string; peso?: number; preguntas: PreguntaSeed[] }[];
}

const SI_NO_INVERSO: OpcionRespuesta[] = [
  { valor: 'NO', etiqueta: 'No se observan', puntaje: 1 },
  { valor: 'SI', etiqueta: 'Sí se observan', puntaje: 0 },
];

/**
 * Lista de chequeo de bienestar animal para CONEJOS (Oryctolagus cuniculus).
 * Estructurada en las dimensiones de bienestar (cinco libertades - OMSA) y adaptada a la
 * producción cunícola en Colombia. El grupo debe ajustar enunciados, pesos y umbrales
 * con el manual de bienestar animal del ICA asignado: todo es editable desde la
 * pantalla de parametrización sin cambiar código (RNF17).
 */
export const CHECKLIST_CONEJOS: DimensionSeed[] = [
  {
    nombre: 'Alimentación y agua',
    descripcion: 'Libre de hambre, sed y desnutrición.',
    peso: 1.2,
    criterios: [
      {
        nombre: 'Suministro de agua',
        preguntas: [
          {
            codigo: 'A1',
            enunciado: '¿Los animales tienen acceso permanente a agua limpia y fresca?',
            tipo: TipoRespuesta.SI_NO,
            peso: 2,
            critica: true,
            recomendacion:
              'Garantizar agua limpia a voluntad: instalar bebederos automáticos tipo chupete en cada jaula y verificar su funcionamiento diariamente.',
          },
          {
            codigo: 'A2',
            enunciado: 'Estado de los bebederos',
            tipo: TipoRespuesta.UNICA,
            opciones: [
              { valor: 'BUENO', etiqueta: 'Todos funcionan y están limpios', puntaje: 1 },
              { valor: 'REGULAR', etiqueta: 'Algunos con fallas o sucios', puntaje: 0.5 },
              { valor: 'MALO', etiqueta: 'La mayoría con fallas', puntaje: 0 },
            ],
            recomendacion: 'Revisar y reparar los bebederos con fugas u obstrucciones; establecer una rutina de limpieza.',
          },
          {
            codigo: 'A3',
            enunciado: 'Frecuencia de lavado y desinfección del sistema de agua',
            tipo: TipoRespuesta.UNICA,
            opciones: [
              { valor: 'SEMANAL', etiqueta: 'Semanal', puntaje: 1 },
              { valor: 'MENSUAL', etiqueta: 'Mensual', puntaje: 0.6 },
              { valor: 'NUNCA', etiqueta: 'Ocasional o nunca', puntaje: 0 },
            ],
            peso: 0.5,
            recomendacion: 'Lavar y desinfectar tanques y tuberías al menos una vez por semana.',
          },
        ],
      },
      {
        nombre: 'Alimentación',
        preguntas: [
          {
            codigo: 'A4',
            enunciado: '¿El alimento es balanceado y adecuado para cada etapa productiva (gestación, lactancia, engorde)?',
            tipo: TipoRespuesta.SI_NO,
            peso: 2,
            recomendacion:
              'Formular la ración por etapa productiva con asesoría técnica (proteína 16-18 % en lactancia, fibra cruda 14-17 %).',
          },
          {
            codigo: 'A5',
            enunciado: '¿Se suministra fibra (heno o forraje de calidad) diariamente?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Suministrar heno o forraje seco de buena calidad a diario para prevenir trastornos digestivos.',
          },
          {
            codigo: 'A6',
            enunciado: 'Condición corporal predominante de las reproductoras',
            tipo: TipoRespuesta.UNICA,
            ayuda: 'Palpar columna, costillas y cadera de una muestra de reproductoras (escala 1-5).',
            opciones: [
              { valor: '1', etiqueta: '1 - Muy delgada', puntaje: 0 },
              { valor: '2', etiqueta: '2 - Delgada', puntaje: 0.5 },
              { valor: '3', etiqueta: '3 - Ideal', puntaje: 1 },
              { valor: '4', etiqueta: '4 - Gorda', puntaje: 0.5 },
              { valor: '5', etiqueta: '5 - Obesa', puntaje: 0 },
            ],
            recomendacion: 'Ajustar la cantidad de alimento según la condición corporal y el estado reproductivo de cada coneja.',
          },
          {
            codigo: 'A7',
            enunciado: '¿El alimento se almacena en lugar seco, sobre estibas y protegido de plagas?',
            tipo: TipoRespuesta.SI_NO,
            peso: 0.5,
            recomendacion: 'Almacenar el concentrado sobre estibas, en un sitio seco, ventilado y con control de roedores.',
          },
        ],
      },
    ],
  },
  {
    nombre: 'Instalaciones y ambiente',
    descripcion: 'Libre de incomodidad: alojamiento, espacio y condiciones ambientales.',
    peso: 1.2,
    criterios: [
      {
        nombre: 'Alojamiento',
        preguntas: [
          {
            codigo: 'I1',
            enunciado: 'Área disponible por coneja reproductora',
            tipo: TipoRespuesta.NUMERICA,
            ayuda: 'Medir largo × ancho de la jaula en centímetros.',
            config: { optimoMin: 3500, unidad: 'cm²' },
            recomendacion: 'Ampliar las jaulas de reproductoras a un mínimo de 3.500 cm² con nidal externo o desmontable.',
          },
          {
            codigo: 'I2',
            enunciado: 'Densidad de animales en engorde',
            tipo: TipoRespuesta.NUMERICA,
            config: { optimoMin: 0, optimoMax: 16, unidad: 'conejos/m²' },
            recomendacion: 'Reducir la densidad de engorde a máximo 16 conejos/m² (aprox. 40 kg/m² al final del ciclo).',
          },
          {
            codigo: 'I3',
            enunciado: '¿Jaulas y pisos están en buen estado, sin bordes cortantes ni alambres sueltos que causen lesiones?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            peso: 1.5,
            recomendacion: 'Reparar o reemplazar inmediatamente las jaulas con alambres sueltos o bordes cortantes.',
          },
          {
            codigo: 'I4',
            enunciado: '¿Las reproductoras disponen de nidal con material de cama limpio antes del parto?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            recomendacion: 'Instalar el nidal con viruta o paja limpia 3 a 4 días antes de la fecha probable de parto.',
          },
          {
            codigo: 'I5',
            enunciado: '¿Existen reposapatas o plataformas que reduzcan la pododermatitis?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Instalar reposapatas plásticos en las jaulas de reproductores para disminuir lesiones plantares.',
          },
        ],
      },
      {
        nombre: 'Condiciones ambientales',
        preguntas: [
          {
            codigo: 'I6',
            enunciado: 'Temperatura dentro del galpón al momento de la visita',
            tipo: TipoRespuesta.NUMERICA,
            config: { optimoMin: 15, optimoMax: 25, unidad: '°C' },
            recomendacion:
              'Controlar la temperatura (15-25 °C) con cortinas, aislamiento del techo, sombra o ventilación forzada.',
          },
          {
            codigo: 'I7',
            enunciado: 'Ventilación y concentración de amoníaco percibida',
            tipo: TipoRespuesta.UNICA,
            opciones: [
              { valor: 'BUENA', etiqueta: 'Buena ventilación, sin olor a amoníaco', puntaje: 1 },
              { valor: 'MODERADA', etiqueta: 'Olor moderado', puntaje: 0.5 },
              { valor: 'MALA', etiqueta: 'Olor fuerte e irritante', puntaje: 0 },
            ],
            peso: 1.5,
            recomendacion: 'Mejorar la ventilación y aumentar la frecuencia de retiro de excretas para reducir el amoníaco.',
          },
          {
            codigo: 'I8',
            enunciado: '¿El galpón protege a los animales de lluvia, viento, sol directo y depredadores?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            recomendacion: 'Adecuar el galpón con techo, cortinas y malla perimetral contra depredadores.',
          },
          {
            codigo: 'I9',
            enunciado: 'Frecuencia de retiro de excretas',
            tipo: TipoRespuesta.UNICA,
            opciones: [
              { valor: 'SEMANAL', etiqueta: 'Diaria o semanal', puntaje: 1 },
              { valor: 'QUINCENAL', etiqueta: 'Quincenal', puntaje: 0.5 },
              { valor: 'MENSUAL', etiqueta: 'Mensual o mayor', puntaje: 0 },
            ],
            recomendacion: 'Retirar las excretas al menos una vez por semana y compostarlas lejos del galpón.',
          },
          {
            codigo: 'I10',
            enunciado: '¿Se garantiza un fotoperiodo adecuado (aprox. 16 h de luz en reproductoras)?',
            tipo: TipoRespuesta.SI_NO,
            peso: 0.5,
            recomendacion: 'Complementar con luz artificial para lograr cerca de 16 horas de luz en reproductoras.',
          },
        ],
      },
    ],
  },
  {
    nombre: 'Sanidad',
    descripcion: 'Libre de dolor, lesiones y enfermedad.',
    peso: 1.3,
    criterios: [
      {
        nombre: 'Plan sanitario y registros',
        preguntas: [
          {
            codigo: 'S1',
            enunciado: '¿La granja cuenta con un plan sanitario avalado por un médico veterinario?',
            tipo: TipoRespuesta.SI_NO,
            peso: 2,
            recomendacion: 'Elaborar un plan sanitario con un médico veterinario (vacunación, desparasitación y control de enfermedades).',
          },
          {
            codigo: 'S2',
            enunciado: '¿Se llevan registros sanitarios (tratamientos, vacunas, mortalidad)?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Implementar registros sanitarios por jaula/lote con fecha, producto, dosis y responsable.',
          },
          {
            codigo: 'S3',
            enunciado: 'Soporte documental del plan sanitario o de los registros',
            tipo: TipoRespuesta.EVIDENCIA,
            obligatoria: false,
            peso: 0.5,
            recomendacion: 'Mantener disponibles los soportes del plan sanitario para las visitas de seguimiento.',
          },
        ],
      },
      {
        nombre: 'Estado de salud del lote',
        preguntas: [
          {
            codigo: 'S4',
            enunciado: 'Porcentaje de animales con pododermatitis (mal de patas)',
            tipo: TipoRespuesta.NUMERICA,
            config: { optimoMin: 0, optimoMax: 5, unidad: '%' },
            recomendacion: 'Tratar los animales afectados, instalar reposapatas y revisar el tipo de piso de las jaulas.',
          },
          {
            codigo: 'S5',
            enunciado: 'Mortalidad de gazapos lactantes en el último mes',
            tipo: TipoRespuesta.NUMERICA,
            config: { optimoMin: 0, optimoMax: 15, unidad: '%' },
            peso: 1.5,
            recomendacion: 'Revisar nidales, temperatura y producción de leche de las madres para reducir la mortalidad en lactancia.',
          },
          {
            codigo: 'S6',
            enunciado: 'Signos clínicos observados en el lote',
            tipo: TipoRespuesta.MULTIPLE,
            opciones: [
              { valor: 'NINGUNO', etiqueta: 'Ninguno', puntaje: 1 },
              { valor: 'DIARREA', etiqueta: 'Diarrea', puntaje: 0 },
              { valor: 'RESPIRATORIO', etiqueta: 'Secreción nasal / estornudos', puntaje: 0 },
              { valor: 'SARNA', etiqueta: 'Lesiones en piel u orejas (sarna)', puntaje: 0 },
              { valor: 'ABSCESOS', etiqueta: 'Abscesos', puntaje: 0 },
              { valor: 'DENTAL', etiqueta: 'Maloclusión dental', puntaje: 0 },
            ],
            peso: 1.5,
            recomendacion: 'Solicitar diagnóstico veterinario de los signos observados y aplicar el tratamiento indicado.',
          },
          {
            codigo: 'S7',
            enunciado: '¿Los animales enfermos se separan en un área de aislamiento?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Destinar jaulas de aislamiento alejadas del lote principal para animales enfermos.',
          },
        ],
      },
      {
        nombre: 'Bioseguridad',
        preguntas: [
          {
            codigo: 'S8',
            enunciado: 'Medidas de bioseguridad implementadas',
            tipo: TipoRespuesta.MULTIPLE,
            opciones: [
              { valor: 'PEDILUVIO', etiqueta: 'Pediluvio a la entrada', puntaje: 0.25 },
              { valor: 'VISITAS', etiqueta: 'Control y registro de visitas', puntaje: 0.25 },
              { valor: 'PLAGAS', etiqueta: 'Control de roedores y plagas', puntaje: 0.25 },
              { valor: 'CUARENTENA', etiqueta: 'Cuarentena de animales nuevos', puntaje: 0.25 },
            ],
            recomendacion: 'Implementar pediluvio, control de visitas, control de plagas y cuarentena de animales nuevos.',
          },
          {
            codigo: 'S9',
            enunciado: '¿La eutanasia se realiza por métodos humanitarios y por personal capacitado?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            recomendacion: 'Capacitar al personal en eutanasia humanitaria y documentar el procedimiento autorizado.',
          },
        ],
      },
    ],
  },
  {
    nombre: 'Comportamiento',
    descripcion: 'Libre de miedo y angustia; libre para expresar su comportamiento natural.',
    peso: 1,
    criterios: [
      {
        nombre: 'Comportamiento natural',
        preguntas: [
          {
            codigo: 'C1',
            enunciado: 'Elementos de enriquecimiento ambiental disponibles',
            tipo: TipoRespuesta.MULTIPLE,
            opciones: [
              { valor: 'HENO', etiqueta: 'Heno o paja para manipular', puntaje: 0.35 },
              { valor: 'ROER', etiqueta: 'Bloques o palos para roer', puntaje: 0.35 },
              { valor: 'PLATAFORMA', etiqueta: 'Plataformas o escondites', puntaje: 0.3 },
            ],
            recomendacion: 'Incorporar enriquecimiento: palos de madera no tratada para roer, heno y plataformas.',
          },
          {
            codigo: 'C2',
            enunciado: '¿Los gazapos post-destete se alojan en grupo?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Alojar los gazapos destetados en grupos estables de la misma camada.',
          },
          {
            codigo: 'C3',
            enunciado: '¿Se observan estereotipias (morder barrotes, movimientos repetitivos) o agresiones?',
            tipo: TipoRespuesta.UNICA,
            opciones: SI_NO_INVERSO,
            recomendacion: 'Identificar la causa de las estereotipias (espacio, aburrimiento, estrés) y aumentar el enriquecimiento.',
          },
        ],
      },
      {
        nombre: 'Relación humano-animal',
        preguntas: [
          {
            codigo: 'C4',
            enunciado: 'Reacción de los animales ante la aproximación del evaluador',
            tipo: TipoRespuesta.ESCALA,
            ayuda: '1 = huida o pánico · 3 = indiferencia · 5 = se acercan con curiosidad',
            config: { min: 1, max: 5 },
            recomendacion: 'Promover un manejo tranquilo y rutinario para disminuir el miedo de los animales hacia las personas.',
          },
          {
            codigo: 'C5',
            enunciado: 'Observaciones sobre el comportamiento',
            tipo: TipoRespuesta.TEXTO,
            obligatoria: false,
            peso: 0,
          },
        ],
      },
    ],
  },
  {
    nombre: 'Manejo, transporte y sacrificio',
    descripcion: 'Prácticas del personal durante el manejo, transporte y beneficio.',
    peso: 1.3,
    criterios: [
      {
        nombre: 'Personal y manejo',
        preguntas: [
          {
            codigo: 'M1',
            enunciado: '¿El personal está capacitado en bienestar animal y manejo de conejos?',
            tipo: TipoRespuesta.SI_NO,
            recomendacion: 'Programar capacitaciones periódicas en bienestar animal (SENA, ICA, gremios).',
          },
          {
            codigo: 'M2',
            enunciado: '¿Los conejos se sujetan correctamente (piel del dorso con apoyo de los cuartos traseros, nunca por orejas o patas)?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            peso: 1.5,
            recomendacion: 'Corregir de inmediato la técnica de sujeción: nunca levantar a los conejos por las orejas o las patas.',
          },
          {
            codigo: 'M3',
            enunciado: 'Edad promedio al destete',
            tipo: TipoRespuesta.NUMERICA,
            config: { optimoMin: 28, optimoMax: 42, unidad: 'días' },
            recomendacion: 'Realizar el destete entre los 28 y 42 días de edad.',
          },
          {
            codigo: 'M4',
            enunciado: '¿La identificación (tatuaje o arete) se realiza por personal entrenado y sin causar dolor innecesario?',
            tipo: TipoRespuesta.SI_NO,
            peso: 0.5,
            recomendacion: 'Entrenar al personal en técnicas de identificación y usar equipos en buen estado.',
          },
        ],
      },
      {
        nombre: 'Transporte y sacrificio',
        preguntas: [
          {
            codigo: 'M5',
            enunciado: 'Condiciones de transporte de los animales',
            tipo: TipoRespuesta.UNICA,
            opciones: [
              { valor: 'ADECUADO', etiqueta: 'Guacales ventilados, sin hacinamiento y viajes cortos', puntaje: 1 },
              { valor: 'PARCIAL', etiqueta: 'Condiciones parcialmente adecuadas', puntaje: 0.5 },
              { valor: 'INADECUADO', etiqueta: 'Hacinamiento o sin protección', puntaje: 0 },
              { valor: 'NA', etiqueta: 'No aplica (no transporta animales)', puntaje: 0 },
            ],
            recomendacion: 'Transportar en guacales ventilados, sin hacinamiento, en horas frescas y por el menor tiempo posible.',
          },
          {
            codigo: 'M6',
            enunciado: '¿El sacrificio se realiza con insensibilización (aturdimiento) previa?',
            tipo: TipoRespuesta.SI_NO,
            critica: true,
            recomendacion: 'Implementar aturdimiento previo al sacrificio por personal capacitado o llevar los animales a planta autorizada.',
          },
          {
            codigo: 'M7',
            enunciado: 'Registro fotográfico de instalaciones y animales',
            tipo: TipoRespuesta.EVIDENCIA,
            obligatoria: false,
            peso: 0.5,
          },
        ],
      },
    ],
  },
];
