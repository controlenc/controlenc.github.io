import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog, CalificacionViewModel, buildUrl, loadSearchParams, saveSearchParams } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/profesor/calificacion';
  }
  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }
  async listMaterias() {
    const response = await this.api.getRequest(
      `${this.prefix}/listarMaterias.php`
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async listEstudiantes(periodoId, materiaId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/listarEstudiantes.php`, { periodoId, materiaId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setCalificaciones(materiaId, periodoId, calificaciones) {
    const body = { materiaId, periodoId, calificaciones };
    const response = await this.api.postRequest(
      `${this.prefix}/setCalificaciones.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    this.params = loadSearchParams();

    this.materias = ko.observableArray();
    this.estudiantes = ko.observableArray();

    this.materia = ko.observable();
    this.materia.subscribe(async () => await this.refresh());

    this.model.listMaterias().then(
      async (response) => {
        this.materias([]);
        this.materia(null);
        if (response?.message) {
          await this.info.open(response?.message);
        }
        const materias = response?.data ?? [];
        this.materias(materias);
        if (materias.length === 1) {
          this.materia(materias[0]);
        } else {
          const periodoId = this.params.periodoId ?? null;
          const materiaId = this.params.materiaId ?? null;
          if (Number.isInteger(periodoId) && Number.isInteger(materiaId)) {
            const found = materias.find(materia => materia.periodoId == periodoId && materia.materiaId == materiaId);
            this.materia(found ?? null);
          }
        }
      }
    );
  }

  async refresh() {
    const periodoId = this.materia()?.periodoId;
    const materiaId = this.materia()?.materiaId;
    saveSearchParams({
      periodoId,
      materiaId
    });
    if (periodoId && materiaId) {
      this.estudiantes([]);
      const response = await this.model.listEstudiantes(periodoId, materiaId);
      if (response?.message) {
        await this.info.open(response?.message);
      }
      const estudiantes = response?.data ?? [];
      estudiantes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

      this.estudiantes(estudiantes.map(estudiante => ({
        estudianteId: estudiante.estudianteId,
        documentoId: estudiante.documentoId,
        nombre: estudiante.nombre,
        calificacion: new CalificacionViewModel(estudiante.calificacion),
      })));
    }
  }

  async save() {
    const estudiantes = this.estudiantes().filter(estudiante => estudiante.calificacion.isDirty());
    const calificaciones = estudiantes.map(estudiante => ({
      estudianteId: estudiante.estudianteId,
      calificacion: parseFloat(estudiante.calificacion.value())
    })).filter(item => Number.isFinite(item.calificacion));

    if (calificaciones.length) {
      const periodoId = this.materia()?.periodoId;
      const materiaId = this.materia()?.materiaId;

      const response = await this.model.setCalificaciones(materiaId, periodoId, calificaciones);
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data?.updated) {
        for (const calificacion of calificaciones) {
          const found = this.estudiantes().find(estudiante => estudiante.estudianteId === calificacion.estudianteId);
          found.calificacion.initVal = calificacion.calificacion;
          found.calificacion.value(calificacion.calificacion);
        }
      }
    } else {
      await this.info.open("Las calificaciones no han cambiado.");
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));

document.querySelector("#calificaciones")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.preventDefault();
});