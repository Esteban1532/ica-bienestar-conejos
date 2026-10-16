# Flujo de trabajo con Git

## Ramas (Git Flow simplificado)

| Rama | Uso |
|---|---|
| `main` | Versión estable entregable. Solo recibe merges desde `develop` (o `hotfix/*`). Se etiqueta con versiones `vX.Y.Z`. |
| `develop` | Integración de funcionalidades terminadas. |
| `feature/<descripcion>` | Una funcionalidad o módulo. Sale de `develop` y vuelve a `develop` con *merge* `--no-ff`. |
| `fix/<descripcion>` | Corrección de errores sobre `develop`. |
| `hotfix/<descripcion>` | Corrección urgente sobre `main`. |

```bash
git checkout develop && git pull
git checkout -b feature/plan-mejora
# ... commits ...
git push -u origin feature/plan-mejora   # abrir Pull Request hacia develop
```

## Mensajes de commit ([Conventional Commits](https://www.conventionalcommits.org/es/))

```
<tipo>(<alcance>): <descripción en presente> (RFxx)
```

Tipos: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `style`.
Ejemplo: `feat(evaluaciones): guardado parcial con fecha y hora (RF16)`.

## Pull Requests

- Descripción con los requerimientos que cubre y capturas si cambia la interfaz.
- Debe pasar el pipeline de CI (build del backend y frontend + pruebas).
- Al menos una revisión de otro integrante antes de hacer merge.

## Reglas

- Nunca subir `.env`, credenciales, `node_modules/`, bases de datos locales ni evidencias (`.gitignore`).
- La parametrización de la especie se versiona en `backend/src/database/seeds/`.
