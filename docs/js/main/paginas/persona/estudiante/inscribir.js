import Api from "../../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams, saveSearchParams } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/estudiante/inscripcion/';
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

  async inscribir(estudianteId, periodoId) {
    const body = { inscripcion: { estudianteId, periodoId } };
    const response = await this.api.postRequest(`${this.prefix}/inscribir.php`, body);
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
    this.id = null;
    this.estudianteId = this.params.estudianteId ?? null;
    this.ofertas = ko.observableArray();
    this.oferta = ko.observable();
    this.planes = ko.observableArray();
    this.plan = ko.observable();
    this.periodos = ko.observableArray();
    this.periodo = ko.observable();

    const updateUrl = () => saveSearchParams({
      'estudianteId': this.estudianteId,
      ofertaId: this.oferta(),
      planId: this.plan(),
      periodoId: this.periodo(),
    });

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
          this.plan(this.params.planId ?? null);
        }
      }
      updateUrl();
    };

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
          this.periodo(this.params.periodoId ?? null);
        }
      }
      updateUrl();
    };

    this.oferta.subscribe(ofertaSeleccionada);
    this.plan.subscribe(planSeleccionado);
    this.periodo.subscribe(updateUrl);

    this.model.listOfertas().then(
      (response) => {
        const ofertas = response['data'];
        this.ofertas(ofertas);
        if (ofertas.length === 1) {
          this.oferta(ofertas[0].id);
        } else {
          this.oferta(this.params.ofertaId ?? null);
        }
        updateUrl();
      }
    );

    this.canCreate = this.model.isGranted('CrearInscripciones');
  }

  async goEdit() {
    if (this.id) {
      go(`inscripcion.html`, { estudianteId: this.estudianteId, inscripcionId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go('../estudiante.html', { estudianteId: this.estudianteId });
  }

  async save() {
    if (!this.canCreate) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const response = await this.model.inscribir(this.estudianteId, this.periodo());
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.created) {
      this.id = response?.data?.id;
      this.goEdit();
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));