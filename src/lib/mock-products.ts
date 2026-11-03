/** Re-export full demo catalog – see mock-catalog.ts */
export {
  MOCK_PRODUCTS,
  MOCK_PRODUCT_COUNT,
  getMockProductBySlug,
  saveLocalProduct,
  deleteLocalProduct,
  initializeMockProductsOnClient,
  syncServerProducts,
  ensureTuyaCatalogLoaded,
  isDemoOrTestProduct,
  getDeletedCatalogItems,
  saveDeletedCatalogItem,
  removeDeletedCatalogItem,
  isCatalogItemDeleted,
  readEditedProducts,
  persistEditedProducts,
} from "@/lib/mock-catalog";
