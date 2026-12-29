import Api from "../../../Api.js";
import { InfoDialog } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {

  /** @param {Api} api */
  constructor(api) {
    this.api = api;
  }
  async searchUsers(query, limit, offset = 0) {
    const params = new URLSearchParams();
    if (query.length) {
      params.append('query', query);
    }
    if (offset) {
      params.append('offset', offset);
    }
    params.append('limit', limit);

    const resource = `/sistema/usuario/searchUsuario.php?${params.toString()}`;

    const response = await this.api.getRequest(resource);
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
    Api.SetAlert(async (message)=>this.info.open(message));

    const params = new URLSearchParams(window.location.search);
    this.query = ko.observable(params.get('query') ?? '');
    this.limit = parseInt(params.get('limit', 10) ?? 10);
    this.offset = parseInt(params.get('offset') ?? 0);
    this.prev = ko.observable(false);
    this.next = ko.observable(false);
    this.usuarios = ko.observableArray([]);

    this.canCreate = this.api.auth.isGranted('CrearUsuarios');
    this.refresh();
  }

  async refresh() {
    const response = await this.model.searchUsers(this.query(), this.limit, this.offset);
    if (response?.error) {
      console.error(response?.error);
    }
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data) {
      this.usuarios(response?.data.usuarios ?? []);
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
    this.usuarios([]);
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

  create() {
    window.location = 'usuario.html'
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));