import Api from "../../../../Api.js";
import { ConfirmDialog, CsvBlob, InfoDialog } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/hoja-de-asistencias';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async getMateria(materiaId) {
    const params = new URLSearchParams();
    params.append('materiaId', materiaId);
    const response = await this.api.getRequest(`/academico/materia/getMateria.php?${params.toString()}`);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPlanes(materiaId) {
    const params = new URLSearchParams();
    params.append('materiaId', materiaId);

    const resource = `${this.prefix}/listPlan.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPeriodos(materiaId, planId) {
    const params = new URLSearchParams();
    params.append('materiaId', materiaId);
    params.append('planId', planId);

    const resource = `${this.prefix}/listPeriodo.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listEstudiantes(materiaId, periodoId) {
    const params = new URLSearchParams();
    params.append('materiaId', materiaId);
    params.append('periodoId', periodoId);

    const resource = `${this.prefix}/listEstudiantes.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  updateUrl() {
    const p = new URLSearchParams();
    if (this.oferta()) {
      p.append('ofertaId', this.oferta());
    }
    if (this.materiaId()) {
      p.append('materiaId', this.materiaId());
    }
    if (this.plan()) {
      p.append('planId', this.plan());
    }
    if (this.periodo()) {
      p.append('periodoId', this.periodo().id);
    }
    history.replaceState({}, '', p.size ? `?${p.toString()}` : window.location.pathname);
  };

  /** @param {Model} model */
  constructor(model) {
    this.model = model;
    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    const params = new URLSearchParams(window.location.search);

    const ofertaId = params.get('ofertaId');
    this.oferta = ko.observable(ofertaId ? parseInt(ofertaId) : null);
    const materiaId = params.get('materiaId');
    if (!materiaId) {
      params.delete('materiaId');
      window.location = `./index.html?${params.toString()}`;
      return;
    }
    this.materiaId = ko.observable(parseInt(materiaId));
    this.materia = ko.observable();
    this.model.getMateria(this.materiaId()).then(response => this.materia(response?.data?.materia));

    this.estudiantes = ko.observable();

    this.periodos = ko.observableArray();
    this.periodo = ko.observable();
    this.periodo.subscribe((periodoId) => {
      this.estudiantes(null);
      this.updateUrl();
    });

    this.planes = ko.observableArray();
    this.plan = ko.observable();
    this.plan.subscribe(async (planId) => {
      this.periodos([]);
      this.periodo(undefined);
      this.updateUrl();
      if (planId) {
        const materiaId = this.materiaId();
        const periodos = await this.model.listPeriodos(materiaId, planId);
        if (Array.isArray(periodos)) {
          this.periodos(periodos);
          if (periodos.length === 1) {
            this.periodo(periodos[0]);
          } else {
            const periodoId = parseInt(params.get('periodoId'));
            if (Number.isInteger(periodoId)) {
              this.periodo(periodos.find(periodo => periodo.id == periodoId));
            }
          }
          if (this.periodo()) {
            this.report();
          }
        }
      }
    });

    this.model.listPlanes(this.materiaId()).then(
      async (response) => {
        this.planes([]);
        this.plan(null);
        const planes = response;
        if (Array.isArray(planes)) {
          planes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
          this.planes(planes);
          if (planes.length === 1) {
            this.plan(planes[0].id);
          } else {
            const planId = parseInt(params.get('planId'));
            if (Number.isInteger(planId)) {
              const found = planes.find(plan => plan.id == planId);
              this.plan(found ? found.id : null);
            }
          }
        }
      }
    );
  }

  async report() {
    const materiaId = this.materiaId();
    const periodoId = this.periodo().id;
    if (materiaId && periodoId) {
      const estudiantes = await this.model.listEstudiantes(materiaId, periodoId);
      estudiantes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      for (const estudiante of estudiantes) {
        estudiante.correos = JSON.parse(estudiante.correos).join(',');
        estudiante.telefonos = JSON.parse(estudiante.telefonos).join(',');
      }
      this.estudiantes(estudiantes);
    }
  }

  csv() {
    const csv = [];
    const materia = this.materia();
    const periodo = this.periodo();
    const estudiantes = this.estudiantes();
    if (materia && periodo) {
      csv.push(['Escuela Nacional de Cine', '', '', '', '']);
      csv.push([`Materia: ${materia.nombre}`, '', '', '', `Periodo: ${periodo.nombre}`]);
      csv.push(['Fecha', '', '', '', '']);
    }
    if (estudiantes) {
      csv.push(['#', 'Estudiante', 'Observaciones', 'Correos', 'Telefonos']);
      for (let i = 0; i < estudiantes.length; i++) {
        csv.push([
          i,
          estudiantes[i].nombre,
          '',
          `${estudiantes[i].correos},`,
          `${estudiantes[i].telefonos},`,
        ]);
      }
    }
    return csv;
  }

  csvName() {
    const materia = this.materia();
    const periodo = this.periodo();
    let name = "Hoja de Asistencias";
    if (materia) {
      name += ` - ${materia.nombre}`;
    }
    if (periodo) {
      name += ` - ${periodo.nombre}`;
    }
    return `${name}.csv`;
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));