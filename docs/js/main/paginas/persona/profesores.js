import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams, saveSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/profesor';
  }

  async search(query, limit, offset = 0, archived = false) {
    const resource = buildUrl(`${this.prefix}/searchProfesor.php`, {
      query, limit, offset, archived: archived ? 'true' : 'false'
    });
    const response = await this.api.getRequest(resource);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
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
    this.query = ko.observable(this.params.query ?? '');
    this.archived = ko.observable(this.params.archived ?? 0);
    this.archived.subscribe(async () => await this.search());

    this.limit = 10;
    this.offset = 0;
    this.prev = ko.observable(false);
    this.next = ko.observable(false);

    this.profesores = ko.observableArray([]);
    this.canCreate = this.model.isGranted('CrearProfesores');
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
      this.profesores(response?.data.profesores ?? []);
      this.prev(response?.data.prev ?? false);
      this.next(response?.data.next ?? false);
    }
  }

  async search() {
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.profesores([]);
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
    go('profesor.html');
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));