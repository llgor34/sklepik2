package pl.breakpoint.catalog;

record CategoryResponse(long id, String name) {

  static CategoryResponse of(Category category) {
    return new CategoryResponse(category.id(), category.name());
  }
}
