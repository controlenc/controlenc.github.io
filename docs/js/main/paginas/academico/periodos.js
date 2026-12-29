import Api from "../../../Api.js";
import { buildUrl, go, InfoDialog, loadSearchParams, saveSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/periodo';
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
    const response = await this.api.getRequest(
      buildUrl('/academico/plan/listPlan.php', { ofertaId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async search(planId, query, limit, offset = 0, archived = false) {
    const resource = buildUrl(`${this.prefix}/searchPeriodo.php`, {
      planId, query, limit, offset, archived: archived ? 'true' : 'false'
    });
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.model = new Model(api);

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.params = loadSearchParams();
    this.query = ko.observable(this.params.query ?? '');
    this.archived = ko.observable(this.params.archived ?? 0);
    this.archived.subscribe(async () => await this.search());

    this.limit = 10;
    this.offset = 0;
    this.prev = ko.observable(false);
    this.next = ko.observable(false);

    this.ofertas = ko.observableArray([]);
    this.oferta = ko.observable();


    this.planes = ko.observableArray([]);
    this.plan = ko.observable();

    const ofertaSeleccionada = async (oferta) => {
      this.planes([]);
      this.plan(null);
      if (oferta) {
        const response = await this.model.listPlanes(oferta.id);
        if (response?.message) {
          await this.info.open(response?.message);
        }

        const planes = response?.data ?? [];
        planes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        this.planes(planes);

        if (planes.length === 1) {
          this.plan(planes[0]);
        } else {
          const planId = this.params.planId ?? null;
          if (Number.isInteger(planId)) {
            const found = planes.find(plan => plan.id == planId);
            this.plan(found ? found : null);
          }
        }
      }
    };
    this.oferta.subscribe(async (oferta) => await ofertaSeleccionada(oferta));
    this.plan.subscribe(async () => await this.search());

    this.model.listOfertas().then(
      async (response) => {
        if (response?.message) {
          await this.info.open(response?.message);
        }
        const ofertas = response?.data ?? [];
        ofertas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        this.ofertas(ofertas);

        if (ofertas.length === 1) {
          this.oferta(ofertas[0]);
        } else {
          const ofertaId = this.params.ofertaId ?? null;
          if (Number.isInteger(ofertaId)) {
            const found = ofertas.find(oferta => oferta.id == ofertaId);
            this.oferta(found ? found : null);
          }
        }
      }
    );
    this.periodos = ko.observableArray([]);
    this.canCreate = this.api.auth.isGranted('CrearPeriodos');
  }

  async refresh() {
    saveSearchParams({
      query: this.query(),
      archived: this.archived(),
      ofertaId: this.oferta()?.id,
      planId: this.plan()?.id,
    });
    if (this.plan()) {
      const response = await this.model.search(this.plan().id, this.query(), this.limit, this.offset, this.archived());
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data) {
        this.periodos(response?.data.periodos ?? []);
        this.prev(response?.data.prev ?? false);
        this.next(response?.data.next ?? false);
      }
    }
  }

  async search() {
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.periodos([]);
    await this.refresh();
  }

  async goNext() {
    if (this.next()) {
      this.next(false);
      this.offset = Math.max(this.offset + this.limit, 0);
      await this.refresh();
    }
  }

  async goPrev() {
    if (this.prev()) {
      this.prev(false);
      this.offset = Math.max(this.offset - this.limit, 0);
      await this.refresh();
    }
  }

  create() {
    if (this.plan()) {
      go('periodo.html', { ofertaId: this.oferta()?.id, planId: this.plan()?.id });
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));