import Api from "../../../../Api.js";
import { ConfirmDialog, CsvBlob, InfoDialog } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/inscritos-en-periodo/';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async listOfertas() {
    const resource = `/academico/oferta/listOferta.php`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPlanes(ofertaId) {
    const params = new URLSearchParams();
    params.append('ofertaId', ofertaId);

    const resource = `/academico/plan/listPlan.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async listPeriodos(planId) {
    const params = new URLSearchParams();
    params.append('planId', planId);

    const resource = `/academico/periodo/listPeriodo.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async getEstudiantesEnPeriodo(periodoId) {
    const params = new URLSearchParams();
    params.append('periodoId', periodoId);

    const resource = `${this.prefix}/getEstudiantesEnPeriodo.php?${params.toString()}`;
    const response = await this.api.getRequest(resource);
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

    this.ofertas = ko.observableArray();
    this.oferta = ko.observable();
    this.planes = ko.observableArray();
    this.plan = ko.observable();
    this.periodos = ko.observableArray();
    this.periodo = ko.observable();

    this.estudiantes = ko.observable();
    this.niveles = ko.observable(null);

    this.updateUrl = () => {
      const p = new URLSearchParams();
      if (this.oferta()) {
        p.append('ofertaId', this.oferta());
      }
      if (this.plan()) {
        p.append('planId', this.plan());
      }
      if (this.periodo()) {
        p.append('periodoId', this.periodo().id);
      }
      const pathname = p.size ? `?${p.toString()}` : window.location.pathname;
      history.replaceState({}, '', pathname);
    };

    const ofertaSeleccionada = async (ofertaId) => {
      this.planes([]);
      this.plan(null);
      this.updateUrl();
      if (ofertaId) {
        const response = await this.model.listPlanes(ofertaId);
        if (response?.message) {
          await this.info.open(response?.message);
        }

        const planes = response?.data ?? [];
        planes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        this.planes(planes);

        const planId = parseInt(params.get('planId'));
        if (Number.isInteger(planId)) {
          const found = planes.find(plan => plan.id == planId);
          this.plan(found ? found.id : null);
        }
      }
    };

    const planSeleccionado = async (planId) => {
      this.periodos([]);
      this.periodo(undefined);
      this.updateUrl();
      if (planId) {
        const response = await this.model.listPeriodos(planId);
        if (response?.message) {
          await this.info.open(response?.message);
        }

        const periodos = response?.data ?? [];
        this.periodos(periodos);

        const periodoId = parseInt(params.get('periodoId'));
        if (Number.isInteger(periodoId)) {
          const found = periodos.find(periodo => periodo.id == periodoId);
          this.periodo(found ? found : null);
        }
      }
    };

    const periodoSeleccionado = async (periodoId) => {
      this.updateUrl();
      this.niveles(null);
    };

    this.oferta.subscribe(ofertaSeleccionada);
    this.plan.subscribe(planSeleccionado);
    this.periodo.subscribe(periodoSeleccionado);

    this.model.listOfertas().then(
      async (response) => {
        this.ofertas([]);
        this.oferta(null);
        if (response?.message) {
          await this.info.open(response?.message);
        }
        const ofertas = response?.data ?? [];
        ofertas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        this.ofertas(ofertas);

        const ofertaId = parseInt(params.get('ofertaId'));
        if (Number.isInteger(ofertaId)) {
          const found = ofertas.find(oferta => oferta.id == ofertaId);
          this.oferta(found ? found.id : null);
        }
      }
    );

    this.csvName = ko.pureComputed(() => {
      const periodo = this.periodo();
      let name = "Inscritos en Periodo";
      if (periodo) {
        name += ` - ${periodo.nombre}`;
      }
      return `${name}.csv`;
    });
  }

  async report() {
    const periodoId = this.periodo().id;
    if (periodoId) {
      const estudiantes = await this.model.getEstudiantesEnPeriodo(periodoId);
      estudiantes.sort((a, b) => (a.nivelId - b.nivelId) || a.estudiante.localeCompare(b.estudiante, 'es'))

      let niveles = [];
      let current = null;
      let nivelIndex = 0;
      let globalIndex = 0;
      for (const estudiante of estudiantes) {
        if (current?.nombre != estudiante.nivel) {
          nivelIndex = 0;
          if (current) {
            niveles.push(current);
          }
          current = {
            nombre: estudiante.nivel,
            estudiantes: [],
          };
        }
        current.estudiantes.push({
          globalIndex: ++globalIndex,
          nombre: `${estudiante.cedula} - ${estudiante.estudiante}`,
          estatus: estudiante.retirado ? 'R' : '',
          correos: JSON.parse(estudiante.correos).join(','),
          telefonos: JSON.parse(estudiante.telefonos).join(','),
          nivel: estudiante.nivel,
          nivelIndex: ++nivelIndex,
        });
      }
      if (current) {
        niveles.push(current);
      }
      this.niveles(niveles);
      this.estudiantes(niveles.reduce((prev, curr) => prev + curr.estudiantes.length, 0));
      console.log(this.estudiantes());
    }
  }

  csv() {
    const csv = [];
    const periodo = this.periodo();
    const niveles = this.niveles();
    if (periodo && niveles) {
      csv.push(['',`${periodo?.nombre} (${this.estudiantes()} estudiantes)`]);
      for (const nivel of niveles) {
        csv.push(['']);
        csv.push(['']);
        csv.push(['',`${nivel.nombre} (${nivel.estudiantes.length} estudiantes)`]);
        csv.push(['']);
        csv.push(['','Estudiante', 'Estatus', 'Correos', 'Telefonos']);
        for (const estudiante of nivel.estudiantes) {
          csv.push([
            estudiante.nivelIndex,
            estudiante.nombre,
            estudiante.estatus,
            estudiante.correos + ',',
            estudiante.telefonos + ',',
          ]);
        }
      }
    }
    return csv;
  }
}

MainNav.register('main-nav');
CsvBlob.Register();
ko.applyBindings(new ViewModel(new Model(new Api())));