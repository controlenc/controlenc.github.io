import Api from "../../../Api.js";
import { buildUrl, go, InfoDialog, loadSearchParams, saveSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/oferta'
  }

  async search(query, limit, offset = 0, archived = false) {
    const resource = buildUrl(`${this.prefix}/searchOferta.php`, {
      query, limit, offset, archived: archived ? 'true' : 'false'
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
    this.canCreate = this.api.auth.isGranted('CrearOfertas');
    this.refresh();
  }

  async refresh() {
    saveSearchParams({
      query: this.query(),
      archived: this.archived()
    });
    const response = await this.model.search(this.query(), this.limit, this.offset, this.archived());
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data) {
      this.ofertas(response?.data.ofertas ?? []);
      this.prev(response?.data.prev ?? false);
      this.next(response?.data.next ?? false);
    }
  }

  async search() {
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.ofertas([]);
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
    go('oferta.html');
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));