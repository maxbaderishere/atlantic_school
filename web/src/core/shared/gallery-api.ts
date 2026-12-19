// The /api/gallery endpoints: the approved projects, what the user sent, and the admin's check.
// See app/modules/gallery/router.py. A failed request throws ProjectsApiError.

import type { FetchWithAuth } from "../../api/client.ts";
import type { components } from "../../api/schema.ts";
import { ProjectsApiError, createProjectsClient, unwrap } from "./projects-api.ts";

type Schemas = components["schemas"];

/** An approved project in the list, without its program. */
export type GalleryCard = Schemas["GalleryCard"];
/** A project of the gallery with its program. */
export type GalleryEntry = Schemas["GalleryEntry"];
/** What a student sent, with the state of the check. `revision` goes back with the admin's decision. */
export type ReviewedEntry = Schemas["ReviewedEntry"];
export type GalleryStatus = ReviewedEntry["status"];
export type ReviewBody = Schemas["ReviewBody"];
/** `photo` is base64; without it the picture sent before stays, null removes it. */
export type GallerySubmission = Schemas["GallerySubmission"];

/** Projects of the gallery in one request. */
export const GALLERY_PAGE = 24;
/** Entries of the check in one request. */
export const REVIEW_PAGE = 50;

/**
 * @param fetchWithAuth fetch that adds the access token (auth.ts authorizedFetch).
 */
export function createGalleryApi(fetchWithAuth: FetchWithAuth) {
  const client = createProjectsClient(fetchWithAuth);
  const entry = (id: number) => ({ params: { path: { entry_id: id } } });
  const project = (id: number) => ({ params: { path: { project_id: id } } });

  return {
    /** A page of the approved projects, the latest approved first. */
    list: (offset: number) =>
      unwrap<GalleryCard[]>(
        client.GET("/api/gallery", { params: { query: { limit: GALLERY_PAGE, offset } } }),
      ),
    open: (id: number) => unwrap<GalleryEntry>(client.GET("/api/gallery/{entry_id}", entry(id))),
    /** The picture. An <img> cannot ask for it by its address: the request needs the access token. */
    async photo(id: number): Promise<Blob> {
      const response = await fetchWithAuth(`/api/gallery/${id}/photo`);
      if (!response.ok) {
        throw new ProjectsApiError(response.status, null, `HTTP ${response.status}`);
      }
      return response.blob();
    },
    /** What the user sent, in every state of the check. */
    mine: () => unwrap<ReviewedEntry[]>(client.GET("/api/gallery/mine")),
    /** Sends the project as it is saved now; sent again, it replaces what was there. */
    submit: (projectId: number, body: GallerySubmission) =>
      unwrap<ReviewedEntry>(client.PUT("/api/gallery/mine/{project_id}", { ...project(projectId), body })),
    withdraw: (projectId: number) =>
      unwrap<null>(client.DELETE("/api/gallery/mine/{project_id}", project(projectId))),
    /** Admin only: a page of everyone's entries in one state. */
    forReview: (status: GalleryStatus, offset: number) =>
      unwrap<ReviewedEntry[]>(
        client.GET("/api/gallery/moderation", {
          params: { query: { status, limit: REVIEW_PAGE, offset } },
        }),
      ),
    /** Admin only. */
    review: (id: number, body: ReviewBody) =>
      unwrap<ReviewedEntry>(client.POST("/api/gallery/moderation/{entry_id}", { ...entry(id), body })),
  };
}

export type GalleryApi = ReturnType<typeof createGalleryApi>;
