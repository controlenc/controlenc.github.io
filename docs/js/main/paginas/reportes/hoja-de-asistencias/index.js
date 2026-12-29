import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog } from "../../../../Components.js";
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

  async listOfertas() {
    const resource = `/academico/oferta/listOferta.php`;
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async search(ofertaId, query, limit, offset = 0, archived = false) {
    const params = new URLSearchParams();
    params.append('ofertaId', ofertaId);
    params.append('query', query);
    params.append('limit', limit);
    params.append('offset', offset);
    params.append('archived', archived ? 'true' : 'false');
    const resource = `/academico/materia/searchMateria.php?${params.toString()}`;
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
    const ofertaSeleccionada = async (ofertaId) => {
      const p = new URLSearchParams();
      if (this.oferta()) {
        p.append('ofertaId', this.oferta());
      }
      const pathname = p.size ? `?${p.toString()}` : window.location.pathname;
      history.replaceState({ ofertaId: this.oferta() }, '', pathname);
      this.search();
    };
    this.oferta.subscribe(ofertaSeleccionada);

    this.query = ko.observable(params.get('query') ?? '');
    this.limit = parseInt(params.get('limit', 10) ?? 10);
    this.offset = parseInt(params.get('offset') ?? 0);
    this.prev = ko.observable(false);
    this.next = ko.observable(false);
    this.archived = ko.observable(parseInt(params.get('archived') ?? 0));
    this.archived.subscribe((newValue) => {
      this.search();
    });

    this.materias = ko.observableArray([]);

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
  }

  async refresh() {
    if (this.oferta()) {
      const response = await this.model.search(this.oferta(), this.query(), this.limit, this.offset, this.archived());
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

  search() {
    const params = new URLSearchParams(window.location.search);
    this.limit = parseInt(params.get('limit', 10) ?? 10);
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.materias([]);
    this.refresh();
  }

  goNext() {
    if (this.next()) {
      this.next(false);
      this.offset = Math.max(this.offset + this.limit, 0);
      this.refresh();
    }
  }

  goPrev() {
    if (this.prev()) {
      this.prev(false);
      this.offset = Math.max(this.offset - this.limit, 0);
      this.refresh();
    }
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));