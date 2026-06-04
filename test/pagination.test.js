const ContentAPI = require('../content-api');
const gatsbyNode = require('../gatsby-node');

// Attach Content API pagination metadata to a result array, the same way
// @tryghost/content-api exposes it on browse() responses.
const withMeta = (items, pages) => {
    const arr = items.slice();
    arr.meta = {pagination: {pages}};
    return arr;
};

describe('Content API pagination', function () {
    afterEach(function () {
        return sinon.restore();
    });

    // Ghost 6.x caps the Content API at 100 records per response, so a single
    // browse({limit: 'all'}) only returns the first page. The plugin must page
    // through meta.pagination and concatenate every result.
    it('sources every record when results span multiple pages', function (done) {
        const postsByPage = {
            1: withMeta([{slug: 'post-1'}, {slug: 'post-2'}], 2),
            2: withMeta([{slug: 'post-3'}], 2)
        };
        const postsBrowse = sinon.stub().callsFake(({page}) => Promise.resolve(postsByPage[page]));
        const emptyPage = () => sinon.stub().resolves(withMeta([], 1));

        sinon.replace(ContentAPI, 'configure', function () {
            return {
                posts: {browse: postsBrowse},
                pages: {browse: emptyPage()},
                tags: {browse: emptyPage()},
                authors: {browse: emptyPage()},
                settings: {browse: sinon.stub().resolves({title: 'Ghost'})},
                tiers: {browse: sinon.stub().resolves([])}
            };
        });

        const createNode = sinon.stub();

        gatsbyNode
            .sourceNodes({actions: {createNode}}, {version: 'v5.0'})
            .then(() => {
                // Paged twice (page 1 reported 2 total pages), never relied on limit: 'all'
                postsBrowse.callCount.should.eql(2);
                postsBrowse.getCall(0).args[0].should.have.properties({limit: 100, page: 1});
                postsBrowse.getCall(1).args[0].should.have.properties({limit: 100, page: 2});

                // All three posts across both pages became nodes, and the
                // page-1-then-page-2 concatenation preserves source order
                // (so a published_at-DESC feed stays newest-first).
                const postSlugs = createNode
                    .getCalls()
                    .map(call => call.args[0])
                    .filter(node => node.internal && node.internal.type === 'GhostPost')
                    .map(node => node.slug);
                postSlugs.should.deepEqual(['post-1', 'post-2', 'post-3']);

                done();
            })
            .catch(done);
    });
});
