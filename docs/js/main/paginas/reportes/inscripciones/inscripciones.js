import Api from "../../../../Api.js";
import { ConfirmDialog, CsvBlob, InfoDialog } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/inscripciones/';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async getEstudiante(estudianteId) {
    const params = new URLSearchParams();
    params.append('estudianteId', estudianteId);
    const response = await this.api.getRequest(
      `/persona/estudiante/getEstudiante.php?${params.toString()}`
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async getInscripcion(inscripcionId) {
    const params = new URLSearchParams();
    params.append('inscripcionId', inscripcionId);
    const response = await this.api.getRequest(
      `${this.prefix}/getInscripcion.php?${params.toString()}`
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

    const params = new URLSearchParams(window.location.search);

    const estudianteId = params.get('estudianteId');
    if (!estudianteId) {
      window.location = 'index.html';
      return;
    }
    this.estudianteId = ko.observable(parseInt(estudianteId));
    this.estudiante = ko.observable();

    this.ofertas = ko.observableArray();

    this.oferta = ko.observable();
    this.plan = ko.observable();
    this.inscripcion = ko.observable();
    this.unidades = ko.observable();

    this.oferta.subscribe(async (newVal) => { this.plan(null) });
    this.plan.subscribe(async (newVal) => { this.inscripcion(null) });
    this.inscripcion.subscribe(async (newVal) => { this.unidades(null); });

    this.refresh();
  }

  async refresh() {
    const response = await this.model.getEstudiante(this.estudianteId());

    this.estudiante(response?.data?.estudiante);

    const ofertas = [];
    let ofertaId = null;
    for (const oferta in response?.data?.inscripciones ?? []) {
      const planes = [];
      let planId = null;
      for (const plan in response?.data?.inscripciones[oferta] ?? []) {
        const inscripciones = response?.data?.inscripciones[oferta][plan];
        ofertaId = inscripciones[0].ofertaId;
        planId = inscripciones[0].planId;
        planes.push({
          'id': planId,
          'nombre': plan,
          'inscripciones': inscripciones,
        });
      }
      ofertas.push({
        'id': ofertaId,
        'nombre': oferta,
        'planes': planes,
      });
    }

    this.ofertas(ofertas);
    if (ofertas.length === 1) {
      const oferta = ofertas[0];
      this.oferta(oferta);
      if (oferta.planes.length === 1) {
        const plan = oferta.planes[0];
        this.plan(plan);
        if (plan.inscripciones.length === 1) {
          const inscripcion = plan.inscripciones[0];
          this.inscripcion(inscripcion);
          await this.report();
        }
      }
    }
  }

  async report() {
    const inscripcion = this.inscripcion();
    if (inscripcion) {
      const unidades = await this.model.getInscripcion(inscripcion.id);
      unidades.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      this.unidades(unidades);
    }
  }

  csv() {
    const csv = [];
    const estudiante = this.estudiante();
    const inscripcion = this.inscripcion();
    const unidades = this.unidades();
    if (estudiante && inscripcion) {
      csv.push([`Nombre: ${estudiante.nombre}`, `Periodo: ${inscripcion.periodo}`]);
      csv.push([`Documento: ${estudiante.documentoId}`]);
    }
    if (unidades) {
      let total = 0;
      csv.push(["Unidad Curricular", "Créditos"]);
      for (const unidad of unidades) {
        csv.push([unidad.nombre, unidad.retirada ? 'R' : unidad.creditos]);
        total += unidad.retirada ? 0 : unidad.creditos;
      }
      csv.push(["TOTAL CRÉDITOS INSCRITOS", total]);
    }
    return csv;
  }

  csvName() {
    const estudiante = this.estudiante();
    const inscripcion = this.inscripcion();
    let name = "Inscripcion";
    if (estudiante) {
      name += ` - ${estudiante.nombre}`;
    }
    if (inscripcion) {
      name += ` - ${inscripcion.periodo}`;
    }
    return `${name}.csv`;
  }

  total() {
    const unidades = this.unidades() ?? [];
    return unidades.reduce((acc, curr) => acc + (curr.retirada ? 0 : curr.creditos), 0);
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));