import Api from "../../../Api.js";
import { buildUrl, go, InfoDialog, loadSearchParams, saveSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/materia'
  }

  async listOfertas() {
    const resource = `/academico/oferta/listOferta.php`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async search(ofertaId, query, limit, offset = 0, archived = false) {
    const resource = buildUrl(`${this.prefix}/searchMateria.php`, {
      ofertaId, query, limit, offset, archived: archived ? 'true' : 'false'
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
    this.oferta.subscribe(async () => await this.search());

    this.materias = ko.observableArray([]);
    this.canCreate = this.api.auth.isGranted('CrearMaterias');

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
  }

  async refresh() {
    saveSearchParams({
      query: this.query(),
      archived: this.archived(),
      ofertaId: this.oferta()?.id,
    });
    if (this.oferta()) {
      const response = await this.model.search(this.oferta().id, this.query(), this.limit, this.offset, this.archived());
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data) {
        this.materias(response?.data.materias ?? []);
        this.prev(response?.data.prev ?? false);
        this.next(response?.data.next ?? false);
      }
    }
  }

  async search() {
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.materias([]);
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
    if (this.oferta()) {
      go('materia.html', { ofertaId: this.oferta().id });
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));