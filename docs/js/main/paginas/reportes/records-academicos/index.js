import Api from "../../../../Api.js";
import { ConfirmDialog, InfoDialog } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/reportes/records-academicos/';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async search(query, limit, offset = 0, archived = false) {
    const params = new URLSearchParams();
    params.append('query', query);
    params.append('limit', limit);
    params.append('offset', offset);
    params.append('archived', archived ? 'true' : 'false');
    const resource = `/persona/estudiante/searchEstudiante.php?${params.toString()}`;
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
    this.query = ko.observable(params.get('query') ?? '');
    this.limit = parseInt(params.get('limit', 10) ?? 10);
    this.offset = parseInt(params.get('offset') ?? 0);
    this.prev = ko.observable(false);
    this.next = ko.observable(false);
    this.archived = ko.observable(parseInt(params.get('archived') ?? 0));
    this.archived.subscribe((newValue) => {
      this.search();
    });

    this.estudiantes = ko.observableArray([]);
    this.refresh();
  }

  async refresh() {
    const response = await this.model.search(this.query(), this.limit, this.offset, this.archived());
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data) {
      this.estudiantes(response?.data.estudiantes ?? []);
      this.prev(response?.data.prev ?? false);
      this.next(response?.data.next ?? false);
    }
  }

  search() {
    const params = new URLSearchParams(window.location.search);
    this.limit = parseInt(params.get('limit', 10) ?? 10);
    this.offset = 0;
    this.prev(false);
    this.next(false);
    this.estudiantes([]);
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