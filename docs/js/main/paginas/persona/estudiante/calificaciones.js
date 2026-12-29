import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog, CalificacionViewModel, loadSearchParams, saveSearchParams, buildUrl } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/estudiante/calificacion';
  }
  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async listOfertas() {
    const response = await this.api.getRequest(
      `/academico/oferta/listOferta.php`
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPlanes(ofertaId) {
    const response = await this.api.getRequest(
      buildUrl(`/academico/plan/listPlan.php`, { ofertaId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPeriodos(planId) {
    const response = await this.api.getRequest(
      buildUrl(`/academico/periodo/listPeriodo.php`, { planId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listMaterias(periodoId) {
    const params = new URLSearchParams();
    params.append('periodoId', periodoId);

    const resource = `${this.prefix}/listarMaterias.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listEstudiantes(periodoId, materiaId) {
    const params = new URLSearchParams();
    params.append('periodoId', periodoId);
    params.append('materiaId', materiaId);

    const resource = `${this.prefix}/listarEstudiantes.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setCalificaciones(materiaId, periodoId, calificaciones) {
    const body = { materiaId, periodoId, calificaciones };
    const response = await this.api.postRequest(`${this.prefix}/setCalificaciones.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delCalificacion(materiaId, periodoId, estudianteId) {
    const body = { materiaId, periodoId, estudianteId }
    const response = await this.api.postRequest(`${this.prefix}/delCalificacion.php`, body);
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

    this.ofertas = ko.observableArray();
    this.oferta = ko.observable();
    const ofertaSeleccionada = async (ofertaId) => {
      this.planes([]);
      this.plan(null);
      if (ofertaId) {
        const response = await this.model.listPlanes(ofertaId);
        const planes = response['data'];
        this.planes(planes);
        if (planes.length === 1) {
          this.plan(planes[0].id);
        } else {
          const plan = this.params.planId ?? this.plan();
          this.plan(plan);
        }
      }
    };

    this.planes = ko.observableArray();
    this.plan = ko.observable();
    const planSeleccionado = async (planId) => {
      this.periodos([]);
      this.periodo(null);
      if (planId) {
        const response = await this.model.listPeriodos(planId);
        const periodos = response['data'];
        this.periodos(periodos);
        if (periodos.length === 1) {
          this.periodo(periodos[0].id);
        } else {
          const periodo = this.params.periodoId ?? this.periodo();
          this.periodo(periodo);
        }
      }
    };

    this.periodos = ko.observableArray();
    this.periodo = ko.observable();
    const periodoSeleccionado = async (periodoId) => {
      this.materias([]);
      this.materia(null);
      if (periodoId) {
        const response = await this.model.listMaterias(periodoId);
        const materias = response['data'];
        this.materias(materias);
        if (materias.length === 1) {
          this.materia(materias[0].id);
        } else {
          const materia = this.params.materiaId ?? this.materia();
          this.materia(materia);
        }
      }
    };

    this.materias = ko.observableArray();
    this.materia = ko.observable();
    const materiaSeleccionada = async () => {
      await this.refresh();
    };

    this.oferta.subscribe(ofertaSeleccionada);
    this.plan.subscribe(planSeleccionado);
    this.periodo.subscribe(periodoSeleccionado);
    this.materia.subscribe(materiaSeleccionada);

    this.estudiantes = ko.observableArray();

    this.model.listOfertas().then(
      (response) => {
        const ofertas = response['data'];
        this.ofertas(ofertas);
        if (ofertas.length === 1) {
          this.oferta(ofertas[0].id);
        } else {
          const oferta = this.params.ofertaId ?? this.oferta();
          this.oferta(oferta);
        }
      }
    );

    this.canCreate = this.model.isGranted('CrearCalificaciones');
    this.canUpdate = this.model.isGranted('EditarCalificaciones');
    this.canDelete = this.model.isGranted('BorrarCalificaciones');
  }

  async refresh() {
    saveSearchParams({
      ofertaId: this.oferta(),
      planId: this.plan(),
      periodoId: this.periodo(),
      materiaId: this.materia(),
    });
    if (this.periodo() && this.materia()) {
      this.estudiantes([]);
      const response = await this.model.listEstudiantes(this.periodo(), this.materia());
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
      const response = await this.model.setCalificaciones(this.materia(), this.periodo(), calificaciones);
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

  async deleteCalificacion(estudianteId) {
    if (!this.canDelete) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const found = this.estudiantes().find(estudiante => estudiante.estudianteId === estudianteId);
    if (found) {
      if (!await this.confirm.open(`¿Esta seguro de eliminar la calificacion de '${found.nombre}'?`)) {
        return;
      }
      const response = await this.model.delCalificacion(this.materia(), this.periodo(), estudianteId);
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data?.deleted) {
        found.calificacion.initVal = null;
        found.calificacion.value(null);
      }
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));

document.querySelector("#calificaciones").addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.preventDefault();
});