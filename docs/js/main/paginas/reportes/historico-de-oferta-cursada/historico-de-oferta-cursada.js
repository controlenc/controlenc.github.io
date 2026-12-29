import Api from "../../../../Api.js";
import { ConfirmDialog, CsvBlob, InfoDialog } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/historico-de-oferta-cursada';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async getEstudiante(estudianteId) {
    const params = new URLSearchParams();
    params.append('estudianteId', estudianteId);
    const response = await this.api.getRequest(
      `${this.prefix}/getEstudiante.php?${params.toString()}`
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
    this.nombre = ko.observable();

    this.model.getEstudiante(this.estudianteId()).then(
      estudiante => {
        this.estudiante(estudiante.sort((a, b) => a.fecha.localeCompare(b.fecha, 'es') || a.materia.localeCompare(b.materia, 'es')))
        this.nombre(estudiante[0]?.estudiante);
      }
    );
  }

  csv() {
    const csv = [];
    csv.push(['Documento', 'Periodo', 'Unidad Curricular', 'Calif.', 'Aprobada', 'Créditos', 'Créditos electivos']);
    const estudiante = this.estudiante();
    if (estudiante) {
      for (const e of estudiante) {
        csv.push([
          e.documentoId,
          e.periodo,
          e.materia,
          e.calificacion,
          e.aprobada ? 'S' : 'N',
          e.electiva ? 0 : e.creditos,
          e.electiva ? e.creditos : 0,
        ]);
      }
    }
    return csv;
  }

  csvName() {
    const nombre = this.nombre();
    let name = "Histórico de oferta cursada";
    if (nombre) {
      name += ` - ${nombre}`;
    }
    return `${name}.csv`;
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));