const testUtils = require('./utils');
const ContentAPI = require('../content-api');
const gatsbyNode = require('../gatsby-node');

describe('Basic Functionality', function () {
    beforeEach(function () {
        return sinon.replace(ContentAPI, 'configure', testUtils.MockContentAPI);
    });

    afterEach(function () {
        return sinon.restore();
    });

    it('Gatsby Node is able to create real nodes', function (done) {
        const createNode = sinon.stub();

        gatsbyNode
            .sourceNodes({actions: {createNode}}, {})
            .then(() => {
                createNode.callCount.should.eql(8);

                const nodes = createNode.getCalls().map(call => call.args[0]);

                // Each node is a structurally valid Gatsby node of its own type.
                // (Order is not asserted — node creation is async and order-independent.)
                nodes.forEach(node => node.should.be.a.ValidGatsbyNode(node.internal.type));

                const countByType = nodes.reduce((acc, node) => {
                    acc[node.internal.type] = (acc[node.internal.type] || 0) + 1;
                    return acc;
                }, {});
                countByType.should.deepEqual({
                    GhostPost: 1,
                    GhostPage: 1,
                    GhostTag: 2,
                    GhostAuthor: 2,
                    GhostSettings: 1,
                    GhostTiers: 1
                });

                done();
            })
            .catch(done);
    });
});
