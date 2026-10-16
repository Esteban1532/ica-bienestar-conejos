import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { RolCodigo, TipoCatalogo } from '../common/enums';
import { CatalogoItem } from '../modules/catalogos/catalogo-item.entity';
import { Especie } from '../modules/catalogos/especie.entity';
import { Checklist } from '../modules/checklists/checklist.entity';
import { Criterio } from '../modules/checklists/criterio.entity';
import { Dimension } from '../modules/checklists/dimension.entity';
import { Pregunta } from '../modules/checklists/pregunta.entity';
import { Finca } from '../modules/fincas/finca.entity';
import { InventarioAnimal } from '../modules/fincas/inventario-animal.entity';
import { Rol } from '../modules/usuarios/rol.entity';
import { Usuario } from '../modules/usuarios/usuario.entity';
import { CHECKLIST_CONEJOS } from './seeds/checklist-conejos';

/** Usuarios de prueba para el entorno de desarrollo (documentados en el README). */
const USUARIOS_DEMO = [
  { nombre: 'Administrador ICA', email: 'admin@ica.test', password: 'Admin123*', rol: RolCodigo.ADMIN },
  { nombre: 'Evaluador Demo', email: 'evaluador@ica.test', password: 'Evaluador123*', rol: RolCodigo.EVALUADOR },
  { nombre: 'Consultor Externo', email: 'consultor@ica.test', password: 'Consultor123*', rol: RolCodigo.CONSULTOR },
];

const DEPARTAMENTOS: Record<string, string[]> = {
  Antioquia: ['Medellín', 'Rionegro', 'La Ceja', 'Marinilla', 'Santa Rosa de Osos'],
  Cundinamarca: ['Bogotá D.C.', 'Zipaquirá', 'Fusagasugá', 'Chía', 'Ubaté'],
  Boyacá: ['Tunja', 'Duitama', 'Sogamoso', 'Paipa'],
  Nariño: ['Pasto', 'Ipiales', 'Túquerres'],
  Caldas: ['Manizales', 'Chinchiná', 'Villamaría'],
};

const CATALOGOS: [TipoCatalogo, string[]][] = [
  [TipoCatalogo.TIPO_PRODUCTOR, ['Pequeño productor', 'Mediano productor', 'Gran productor', 'Granja académica']],
  [TipoCatalogo.SISTEMA_PRODUCTIVO, ['Carne', 'Pie de cría', 'Piel y pelo', 'Mascotas', 'Ciclo completo', 'Investigación']],
  [
    TipoCatalogo.CATEGORIA_ANIMAL,
    ['Reproductoras', 'Reproductores', 'Gazapos lactantes', 'Gazapos destetos', 'Engorde', 'Reemplazos'],
  ],
];

/** Carga datos iniciales si la base de datos está vacía. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly ds: DataSource) {}

  async onApplicationBootstrap() {
    if (await this.ds.getRepository(Rol).count()) return;
    this.logger.log('Base de datos vacía: cargando datos iniciales...');
    await this.ds.transaction(async (m) => {
      const roles = await m.save(Rol, [
        { codigo: RolCodigo.ADMIN, nombre: 'Administrador', descripcion: 'Gestiona usuarios, catálogos, parametrización y valida evaluaciones' },
        { codigo: RolCodigo.EVALUADOR, nombre: 'Evaluador', descripcion: 'Registra fincas y diligencia evaluaciones' },
        { codigo: RolCodigo.CONSULTOR, nombre: 'Consultor externo', descripcion: 'Consulta resultados validados y tableros' },
      ]);
      for (const u of USUARIOS_DEMO) {
        await m.save(Usuario, {
          nombre: u.nombre,
          email: u.email,
          passwordHash: await bcrypt.hash(u.password, 10),
          rol: roles.find((r) => r.codigo === u.rol)!,
        });
      }

      const municipios: CatalogoItem[] = [];
      const departamentos: CatalogoItem[] = [];
      for (const [i, [depto, munis]] of Object.entries(DEPARTAMENTOS).entries()) {
        const d = await m.save(CatalogoItem, { tipo: TipoCatalogo.DEPARTAMENTO, codigo: `D${i + 1}`, nombre: depto });
        departamentos.push(d);
        for (const [j, nombre] of munis.entries()) {
          municipios.push(await m.save(CatalogoItem, { tipo: TipoCatalogo.MUNICIPIO, codigo: `D${i + 1}M${j + 1}`, nombre, padre: d }));
        }
      }
      const items: Record<string, CatalogoItem[]> = {};
      for (const [tipo, nombres] of CATALOGOS) {
        items[tipo] = await m.save(
          CatalogoItem,
          nombres.map((nombre, i) => ({ tipo, codigo: `${tipo.slice(0, 3)}${i + 1}`, nombre })),
        );
      }

      const especies = await m.save(Especie, [
        { codigo: 'CONEJO', nombre: 'Conejos', nombreCientifico: 'Oryctolagus cuniculus', activa: true },
        { codigo: 'BOVINO', nombre: 'Bovinos', nombreCientifico: 'Bos taurus', activa: false },
        { codigo: 'PORCINO', nombre: 'Porcinos', nombreCientifico: 'Sus scrofa domesticus', activa: false },
        { codigo: 'AVE', nombre: 'Aves de corral', nombreCientifico: 'Gallus gallus domesticus', activa: false },
      ]);
      const conejo = especies[0];

      await m.save(
        Checklist,
        m.create(Checklist, {
          especie: conejo,
          nombre: 'Lista de chequeo de bienestar animal en granjas cunícolas',
          version: 1,
          activa: true,
          umbralCertificacion: 80,
          fuente:
            'Adaptada de las cinco libertades (OMSA) y lineamientos de bienestar animal del ICA para producción cunícola. Ajustar con el manual asignado al grupo.',
          dimensiones: CHECKLIST_CONEJOS.map((d, i) =>
            m.create(Dimension, {
              nombre: d.nombre,
              descripcion: d.descripcion,
              peso: d.peso,
              orden: i + 1,
              criterios: d.criterios.map((c, j) =>
                m.create(Criterio, {
                  nombre: c.nombre,
                  peso: c.peso ?? 1,
                  orden: j + 1,
                  preguntas: c.preguntas.map((p, k) =>
                    m.create(Pregunta, { obligatoria: true, peso: 1, critica: false, ...p, orden: k + 1 }),
                  ),
                }),
              ),
            }),
          ),
        }),
      );

      const evaluador = await m.findOneByOrFail(Usuario, { email: 'evaluador@ica.test' });
      const categorias = items[TipoCatalogo.CATEGORIA_ANIMAL];
      const fincasDemo = [
        { nombre: 'Granja Cunícola El Edén', registroIca: '05615-0123', propietario: 'María Fernanda López', muni: 1, depto: 0, vereda: 'Vereda Cabeceras', lat: 6.1553, lon: -75.3742, sistema: 0, tipo: 0, inv: [12, 2, 40, 30, 60, 4] },
        { nombre: 'Conejera La Esperanza', registroIca: '15001-0456', propietario: 'Jorge Iván Castro', muni: 10, depto: 2, vereda: 'Vereda Runta', lat: 5.5353, lon: -73.3678, sistema: 4, tipo: 1, inv: [30, 4, 95, 80, 150, 10] },
      ];
      for (const f of fincasDemo) {
        await m.save(
          Finca,
          m.create(Finca, {
            nombre: f.nombre,
            registroIca: f.registroIca,
            propietario: f.propietario,
            email: 'propietario@finca.test',
            telefono: '3000000000',
            departamento: departamentos[f.depto],
            municipio: municipios[f.muni],
            vereda: f.vereda,
            direccion: 'Km 3 vía principal',
            latitud: f.lat,
            longitud: f.lon,
            areaHectareas: 2.5,
            sistemaProductivo: items[TipoCatalogo.SISTEMA_PRODUCTIVO][f.sistema],
            tipoProductor: items[TipoCatalogo.TIPO_PRODUCTOR][f.tipo],
            especies: [conejo],
            creadoPor: evaluador,
            inventario: f.inv.map((cantidad, i) => m.create(InventarioAnimal, { especie: conejo, categoria: categorias[i].nombre, cantidad })),
          }),
        );
      }
    });
    this.logger.log('Datos iniciales cargados (usuarios demo, catálogos, especie Conejos y su checklist v1).');
  }
}
