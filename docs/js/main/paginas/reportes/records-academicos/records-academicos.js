import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog, CsvBlob } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/records-academicos';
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

  async getRecords(estudianteId, planId) {
    const params = new URLSearchParams();
    params.append('estudianteId', estudianteId);
    params.append('planId', planId);

    const response = await this.api.getRequest(
      `${this.prefix}/getRecords.php?${params.toString()}`
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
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

    this.oferta.subscribe(async (newVal) => { this.plan(null) });
    this.plan.subscribe(async (newVal) => { this.records(null) });

    this.records = ko.observable();
    this.round = ko.observable(false);

    this.total = ko.pureComputed(() => {
      const total = { promedio: 0, creditos: 0, electivos: 0, count: 0, };

      const records = this.records() ?? [];
      if (!records.length) {
        return total;
      }

      for (const record of records) {
        if (!record.retirada) {
          total.count++;
          total.promedio += record.calificacion;
          if (record.calificacion >= 10) {
            total.creditos += record.electiva ? 0 : record.creditos;
            total.electivos += record.electiva ? record.creditos : 0;
          }
        }
      }
      if (total.count) {
        const fixed = (total.promedio / total.count);
        total.promedio = this.round() ? Math.round(fixed) : fixed.toFixed(2).toLocaleString('es');
      }
      return total;
    });

    this.refresh(params);
  }

  async refresh(params) {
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
      }
    }
  }
  async report() {
    const plan = this.plan();
    if (plan) {
      const records = await this.model.getRecords(this.estudianteId(), plan.id);
      this.records(records.sort((a, b) => a.fecha.localeCompare(b.fecha, 'es') || a.materia.localeCompare(b.materia, 'es')));
    }
  }
  csv() {
    const csv = [];
    csv.push(['Documento', 'Periodo', 'Unidad Curricular', 'Calif.', 'Aprobada', 'Créditos', 'Créditos electivos']);
    const records = this.records();
    if (records) {
      for (const record of records) {
        csv.push([
          record.documentoId,
          record.periodo,
          record.materia,
          record.calificacion ?? '',
          record.retirada ? 'R' : (record.calificacion >= 10 ? 'S' : 'N'),
          record.electiva ? 0 : record.creditos,
          record.electiva ? record.creditos : 0,
        ]);
      }
      const total = this.total();
      csv.push(['', '', 'PROMEDIO', parseFloat(total.promedio), (total.promedio >= 10 ? 'S' : 'N'), total.creditos, total.electivos]);
    }
    return csv;
  }
  csvName() {
    const estudiante = this.estudiante();
    const plan = this.plan();
    let name = "Récords Academicos";
    if (estudiante) {
      name += ` - ${estudiante.nombre}`;
    }
    if (plan) {
      name += ` - ${plan.nombre}`;
    }
    return `${name}.csv`;
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));